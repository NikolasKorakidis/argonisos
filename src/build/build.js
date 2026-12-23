// Building with the hammer, Valheim-style. Pick a piece from the Build tab (RMB with the hammer out), aim, and a ghost
// shows where it goes: it snaps to the corners and edges of what's already built, R or the mouse wheel turns it, LMB
// places it, MMB (or X) takes a piece down for a full refund. Structures need support: what stands on the ground is
// solid, and support weakens with each piece it passes through (more sideways than upwards). With the hammer out every
// piece is tinted by its support (blue on the ground, then green, yellow, red); pieces left without enough support
// collapse. Pieces have hit points: creatures wear them down, and wood left out in the rain weathers, losing up to half
// of them (home.js); the Repair tool mends them. Aimed at a piece, the prompt tells its hit points and its support.
// Comfort, rest, a fire's smoke and the weathering are home.js, run from update.
import * as THREE from 'three';
import { PIECES, PIECE, BENCH_R } from './pieces.js';
import { loadKit, loadPackLook } from './kit.js';
import { Batches, pieceMatrix, PIECE_LAYER } from './batch.js';
import { heightAt } from '../world/gen.js';
import { clearGrass } from '../world/grass.js';
import { setCut, SHAPE, groundAt } from '../world/groundcut.js';
import { waterAt } from '../world/river.js';
import { camera } from '../render/core.js';
import { input, hit, consume } from '../input.js';
import { burst, dust, addShake } from '../render/fx.js';
import { ITEMS } from '../game/items.js';
import { icon } from '../ui/icons.js';
import { Inventory, COLS } from '../game/inventory.js';
import { askLight, FIRE_SHADOW } from '../render/lights.js';
import { lift } from '../render/over.js';
import { burnLight, burnShape, fireSeed } from '../render/flame.js';
import { fireBundle } from '../render/pixfx.js';
import { wetLike } from '../world/wetness.js';
import { pixelLike } from '../render/pixel.js';
import { SPECIES, STRIDE, CELL } from '../world/flora.js';
import { SITES } from '../world/sites.js';
import { LAB_R } from '../world/maze.js';
import { clamp, angDiff } from '../util/math.js';
import { Home } from './home.js';

const V_LOSS = 0.125, H_LOSS = 0.2, MIN_SUPPORT = 0.1, REACH = 12, G = 8;
// (how far out from the camera a spot's distance from the line of aim counts as it is: nearer, it's grown in proportion,
// as the angle it makes with the crosshair grows: placeGhost)
const LINE_NEAR = 6, LINE_FAR = 0.25;
// (how far proud of a panel's thatch a roof piece stacked on it lies: lift; and what a sloped piece hanging by its top
// loses against one resting on its eave, in snapping: placeGhost)
const STACK = 0.05, HANG = 0.6;
const _v = new THREE.Vector3(), _fs = new THREE.Vector3(), _ray = new THREE.Raycaster();
_ray.layers.enableAll();   // (a batched piece's own meshes are on a layer of their own, which no camera draws: batch.js)
const proxyMat = new THREE.MeshBasicMaterial();   // (the invisible aiming shape's: never drawn)
const ghostMat = (color, emissive) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, emissive, emissiveIntensity: 0.6 });
// The ghost's depth, written by a twin of each of its parts drawn after everything else in the scene (GHOST_Z) and
// nothing of its colour: the air painted after the scene from the depth (atmosphere.js) takes it for what it is (without,
// a ghost against the sky, a roof top hovering in the gap along a roof's top, was taken for sky and painted over, unseen),
// and nothing see-through drawn after the ghost (water, flames, rain, the bench's ring) is hidden behind it, as it was
// while the ghost itself wrote its depth (review, Dec)
const ghostDepth = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }), GHOST_Z = 1000;
// The ghost is tinted by the support the piece would have, as the pieces already built are with the hammer out: green
// standing on the ground or held up well, yellow, then orange as it weakens; red where it can't go at all
const ghostOk = ghostMat(0x7fe08a, 0x2a8a3a), ghostMid = ghostMat(0xf0dc60, 0x8a7a1a), ghostWeak = ghostMat(0xffa050, 0x8a4a12), ghostBad = ghostMat(0xff6a5a, 0x8a2a1a);
// The workbench's reach, shown as Valheim shows it with the hammer out near one: a ring of small amber markers about the
// ground BENCH_R round it, faint, in the ghost's kind of material (one program for both: ghostMat): a small dot of warm
// light every MARK m, a hand's breadth across, like the sparks of Valheim's ring
const reachMat = ghostMat(0xffe0a0, 0xffb050), MARK = 1, MARK_GEO = new THREE.OctahedronGeometry(0.06, 1).toNonIndexed();
reachMat.opacity = 0.5; reachMat.emissiveIntensity = 1;
// (round a workbench's ghost, while you choose where it goes, the markers bigger and closer, MARK_GHOST apart, and
// standing higher, so the whole ring reads across the meadow: ghostReach)
const MARK_GHOST = 0.6, GHOST_GEO = new THREE.OctahedronGeometry(0.11, 0).toNonIndexed();
// (one of them, for the loading screen to compile: the ghosts' program and the rings' are one, so neither stalls the
// frame the hammer's first piece comes up: main.js warmUp)
export const warmBuild = () => [new THREE.Mesh(MARK_GEO, reachMat), new THREE.Mesh(MARK_GEO, ghostDepth)];
// Free placement (Q with a piece up, the user's wish, Dec): no snapping; the piece goes where the aim lands, on the ground
// or on what's built, and turns by the wheel a few degrees a notch (FREE_STEP to a mouse's 100 px notch; a trackpad turns
// it by as little as it glides), or with R held by the mouse as it moves (FREE_TURN radians a pixel; the camera held
// still meanwhile), or an eighth at a tap of R. The ghost glides after the aim and the turn (FREE_EASE, per second)
const FREE_STEP = Math.PI / 36, FREE_TURN = 0.006, FREE_EASE = 22;
// A piece's box in its own frame (its solids, surfaces and snap points), [x0, x1, y0, y1, z0, z1]: how far it reaches
// each way from where it stands, for free placement
function boundsOf(def) {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], add = (x, y, z) => { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], z); b[5] = Math.max(b[5], z); };
  for (const q of def.solids || []) for (const u of [-0.5, 0.5]) add(q[0] + u * q[3], q[1] + u * q[4], q[2] + u * q[5]);
  for (const t of def.tops || []) { add(t.x0, t.y ?? t.y0, t.z0); add(t.x1, t.y ?? t.y1, t.z1); }
  for (const q of def.snaps || []) add(...q);
  return b[0] < Infinity ? b : [0, 0, 0, 0, 0, 0];
}
// A roof panel (ours or a pack's): a slope with a surface, not a ridge or a roof top
const isPanel = (d) => !!d.roofPitch && !d.ridge && !!d.tops;
// The roof top of a pitch, as the hammer's menu has it (pieces.js roofSet: one for each pitch, its widths its variants),
// thatch or shingle (sh: for RPGPP's shingle slopes), the thatch where there's no shingle one of that pitch
const topOf = (pitch, sh) => PIECES.find((p) => p.peaks && !!p.shingle === !!sh && Math.abs(p.roofPitch - pitch) < 0.02) || (sh ? topOf(pitch) : null);
// (how far a point is from a slope's top edge: { c its middle, al along it, w its length })
const edgeOff = (p, e) => { const s = clamp(_v.copy(p).sub(e.c).dot(e.al), -e.w / 2, e.w / 2); return _v.copy(e.c).addScaledVector(e.al, s).distanceTo(p); };
// The nearest a line (o, dir, a unit vector) comes to a segment (its middle m, a unit vector al along it, half its length):
// that distance, and how far along the line
function lineSeg(o, dir, m, al, half) {
  const w = _v.copy(o).sub(m), b = dir.dot(al), dd = dir.dot(w), e = al.dot(w), den = 1 - b * b;
  let s = den < 1e-6 ? 0 : clamp((e - b * dd) / den, -half, half), t = b * s - dd; if (t < 0) t = 0; s = clamp(e + b * t, -half, half); t = Math.max(0, b * s - dd);
  return { dist: Math.hypot(w.x + dir.x * t - al.x * s, w.y + dir.y * t - al.y * s, w.z + dir.z * t - al.z * s), t };
}
// Points in a hash by where they are (cells k m across), for snapping (placeGhost): add keeps each point once (one within a
// hair of it already there stands for it), near says whether one lies within 0.2 m of a point, summing the three axes as
// the snapping always has, and find gives the first thing kept by a point within a cell of it that test passes. (A cell's
// key is its numbers folded into 12 bits each: cells 4096 apart share one, which costs a test, never a wrong answer)
const cellKey = (i, j, l) => ((i & 4095) * 4096 + (j & 4095)) * 4096 + (l & 4095);
class SnapSet {
  constructor(k = 0.2) { this.k = k; this.cells = new Map(); this.list = []; }
  add(p, v = p) {
    if (v === p) { if (this.find(p.x, p.y, p.z, (q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) + Math.abs(q.z - p.z) < 1e-6)) return; this.list.push(p); }
    const k = cellKey(Math.floor(p.x / this.k), Math.floor(p.y / this.k), Math.floor(p.z / this.k)), a = this.cells.get(k); if (a) a.push(v); else this.cells.set(k, [v]);
  }
  find(x, y, z, test) {
    const i = Math.floor(x / this.k), j = Math.floor(y / this.k), l = Math.floor(z / this.k);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = l - 1; c <= l + 1; c++) { const q = this.cells.get(cellKey(a, b, c)); if (q) for (const v of q) if (test(v)) return v; }
    return null;
  }
  near(x, y, z) { return !!this.find(x, y, z, (t) => Math.abs(t.x - x) + Math.abs(t.y - y) + Math.abs(t.z - z) < 0.2); }
}
const supportColor = (s, grounded) => (grounded ? 0x3a6cff : s > 0.7 ? 0x3fd060 : s > 0.4 ? 0xe8d040 : 0xff4a2a);
// (a piece's hit points and its support, as the prompt over it tells them, the support in its tint's colour, Valheim's)
const health = (p) => `${Math.ceil(p.hp)} / ${p.def.hp} · <b style="color:#${supportColor(p.support, p.grounded).toString(16).padStart(6, '0')}">${p.grounded ? 'on the ground' : `support ${Math.round(p.support * 100)}%`}</b>`;
// How much of a piece's support reaches a piece it holds up (p, from q): an eighth is lost going up, a fifth sideways
// (Valheim's wood; a log less, def.loss), for every STEP metres between their middles, so it goes by how far a floor
// reaches out and not by how many pieces it takes (review, Nov: our 3 m pieces let a floor reach 30 m from one wall,
// half as far again as Valheim's; now about 20 m, and a tower of walls some 33 m); a door frame passes all of its own
// to its door
const STEP = 2;
const NO_BENCH = `Needs a workbench within ${BENCH_R} m`;   // (Valheim's "Requires: Workbench": the ghost goes red, and so do removing and mending)
const SACRED = 'Sacred ground: nothing may be built here';   // (Valheim's no-build zones: sacred)
// (the hero's body, as it collides: player.js; how much water over the ground a fire, a bed or a chest can't stand in; how
// near a hostile beast that knows you're there keeps you from sleeping)
const HERO_R = 0.38, WET = 0.05, ENEMY_R = 20;
const carry = (p, q) => (hung(p.def) ? 1 : (1 - (p.pos.y - q.pos.y > 0.3 ? p.def.loss?.[0] ?? V_LOSS : p.def.loss?.[1] ?? H_LOSS)) ** (Math.max(1, p.mid.distanceTo(q.mid)) / STEP));
const midOf = (def, pos, rot) => toWorld(pos, rot, (def.centre ||= centreOf(def)));
// Which of our pieces a piece builds like (its kind: the packs' pieces are in menu categories of their own, pieces.js packDef)
const kindOf = (def) => def.kind || def.cat;
// A door hung in a frame (a gate is a door that needs none: it snaps by its ends as a fence does, pieces.js)
const hung = (def) => !!def.door && !def.gate;
// A doorway: where a door hangs in a piece ({ ox: its middle along the wall, ow: its width, oh: its height }): our door
// frame's, or a pack's wall with a doorway in it, measured (pieces.js packDef). A door fits one about its own width, or
// half that as one of a pair (the packs' double doors), and is stretched to fill it (dress): fill, the width it takes
const FRAME = { ox: 0, ow: 1.4, oh: 2.3 };
const frameOf = (def) => def.frame || (def.id === 'doorframe' ? FRAME : null);
const fill = (door, fr) => { if (!fr) return 0; const k = door.door.w / fr.ow; return k > 0.55 && k < 1.2 ? fr.ow : k > 0.4 && k <= 0.55 ? fr.ow / 2 : 0; };
// the meat on a cooking stand, and the ring over each piece showing how far it has cooked (a ring's arc in 24 steps)
const MEAT_GEO = new THREE.DodecahedronGeometry(0.11, 0).scale(1, 0.8, 1.3), BURN = 2, _cookC = new THREE.Color(), _cookQ = new THREE.Quaternion();
const RING = Array.from({ length: 25 }, (_, i) => new THREE.RingGeometry(0.055, 0.075, 24, 1, Math.PI / 2, -Math.max(0.001, (i / 24) * Math.PI * 2)));
const ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c860, transparent: true, depthWrite: false, side: THREE.DoubleSide }), ringHot = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, depthWrite: false, side: THREE.DoubleSide }), ringBack = new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const STEEP = 0.45;
const _n = new THREE.Vector3();   // (the most the ground may rise across a bed's, a bench's or a chest's footprint)
const toLocal = (p, wx, wz) => { const dx = wx - p.pos.x, dz = wz - p.pos.z, c = Math.cos(-p.rot), s = Math.sin(-p.rot); return [dx * c + dz * s, -dx * s + dz * c]; };   // inverse of a yaw rotation
// How far along a ray it first meets a piece placed at pos, rot (its surfaces and solid parts), or null
const _lr = new THREE.Ray(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _p3 = new THREE.Vector3(), _hb = new THREE.Box3(), _hv = new THREE.Vector3();
function crossT(def, pos, rot, o, dir) {
  const c = Math.cos(-rot), s = Math.sin(-rot), lx = o.x - pos.x, lz = o.z - pos.z;   // the ray in the piece's own frame
  _lr.origin.set(lx * c + lz * s, o.y - pos.y, -lx * s + lz * c); _lr.direction.set(dir.x * c + dir.z * s, dir.y, -dir.x * s + dir.z * c);
  let best = null; const take = (h) => { if (h) { const t = h.distanceTo(_lr.origin); if (best === null || t < best) best = t; } };
  for (const t of def.tops || []) {
    const ya = t.y ?? t.y0, yb = t.y ?? t.y1; _p0.set(t.x0, ya, t.z0); _p1.set(t.x1, ya, t.z0); _p2.set(t.x1, yb, t.z1); _p3.set(t.x0, yb, t.z1);
    take(_lr.intersectTriangle(_p0, _p1, _p2, false, _hv)); take(_lr.intersectTriangle(_p0, _p2, _p3, false, _hv));
  }
  for (const b of def.solids || []) { _hb.setFromCenterAndSize(_p0.set(b[0], b[1], b[2]), _p1.set(b[3], b[4], b[5])); take(_lr.intersectBox(_hb, _hv)); }
  return best;
}
// A piece's surfaces ('top': [{x0,x1,z0,z1,y|y0,y1}]) or solid parts ('solid': [[cx,cy,cz,w,h,d]]) as rectangles turned
// with the piece (centre, half sizes along the piece's own axes, its angle) with a height range, shrunk by `inset`
function rects(list, pos, rot, inset, kind) {
  return (list || []).map((q) => {
    const top = kind === 'top', lx = top ? (q.x0 + q.x1) / 2 : q[0], lz = top ? (q.z0 + q.z1) / 2 : q[2], c = toWorld(pos, rot, [lx, 0, lz]);
    const hx = Math.max(0.02, (top ? Math.abs(q.x1 - q.x0) : q[3]) / 2 - inset), hz = Math.max(0.02, (top ? Math.abs(q.z1 - q.z0) : q[5]) / 2 - inset);   // (a thin wall stays a sliver, not nothing)
    const ya = top ? (q.y ?? q.y0) : q[1] - q[4] / 2 + inset, yb = top ? (q.y ?? q.y1) : q[1] + q[4] / 2 - inset;
    return { x: c.x, z: c.z, hx, hz, rot, y0: pos.y + Math.min(ya, yb) - (top ? 0.25 : 0), y1: pos.y + Math.max(ya, yb) + (top ? 0.05 : 0) };
  }).filter((r) => r.y1 > r.y0);
}
// Do two turned rectangles overlap (separating axes: each one's two sides), with their height ranges overlapping too?
function rectsMeet(a, b) {
  if (a.y1 <= b.y0 || b.y1 <= a.y0) return false;
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const r of [a.rot, b.rot]) for (const [ux, uz] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) {
    const ext = (q) => q.hx * Math.abs(Math.cos(q.rot) * ux - Math.sin(q.rot) * uz) + q.hz * Math.abs(Math.sin(q.rot) * ux + Math.cos(q.rot) * uz);
    if (Math.abs(dx * ux + dz * uz) >= ext(a) + ext(b)) return false;
  }
  return true;
}
// Is a point inside a turned rectangle (from rects)?
const inRect = (r, x, z) => { const dx = x - r.x, dz = z - r.z, c = Math.cos(r.rot), s = Math.sin(r.rot); return Math.abs(dx * c - dz * s) <= r.hx && Math.abs(dx * s + dz * c) <= r.hz; };
// (and how far outside it the point lies: 0 inside)
const rectOut = (r, x, z) => { const dx = x - r.x, dz = z - r.z, c = Math.cos(r.rot), s = Math.sin(r.rot); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - r.hx), Math.max(0, Math.abs(dx * s + dz * c) - r.hz)); };
// (the room round a piece kept bare of what grows, how high over the ground it still clears, and the grass's own room)
// (the tester, 22 Dec: all of it gone where you build: the grass half a metre back, as its blades lean, and whatever reaches in at all)
const CLEAR_M = 0.6, CLEAR_H = 2.2, GRASS_M = 0.5;
// (a piece with no solid parts or surfaces, as a cooking stand: its carved shape's box, [x0, x1, y0, y1, z0, z1])
const boxOf = (def) => { const b = new THREE.Box3(); for (const { geo } of def.carved()) { geo.computeBoundingBox(); b.union(geo.boundingBox); } return [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z]; };
// How far a point is from a piece placed at pos, rot: for a flat piece (a floor, a beam laid level) from the nearest point
// of its surface, so aiming anywhere on or just past where a tile would lie counts; for anything else from its reference
// point (a wall's foot, a roof panel's lower edge), which is what you aim with
function flatReach(def, pos, rot, q) {
  if (def.aimAt) return Math.min(...def.aimAt.map((l) => toWorld(pos, rot, l).distanceTo(q)));   // (stairs: by either end)
  const t = def.tops?.length === 1 && def.tops[0].y !== undefined ? def.tops[0] : null; if (!t) return pos.distanceTo(q);
  const c = Math.cos(-rot), s = Math.sin(-rot), dx = q.x - pos.x, dz = q.z - pos.z, lx = dx * c + dz * s, lz = -dx * s + dz * c;
  const ex = Math.max(Math.min(t.x0, t.x1) - lx, 0, lx - Math.max(t.x0, t.x1)), ez = Math.max(Math.min(t.z0, t.z1) - lz, 0, lz - Math.max(t.z0, t.z1));
  return Math.hypot(ex, q.y - pos.y - t.y, ez) + 0.25 * Math.hypot(dx, dz);   // (of two tiles under the aim, the one centred nearer)
}
// The middle of a piece in its own frame (its surfaces and solid parts, else its snap points), for judging snap spots
function centreOf(def) {
  const pts = [];
  for (const t of def.tops || []) pts.push([(t.x0 + t.x1) / 2, ((t.y ?? t.y0) + (t.y ?? t.y1)) / 2, (t.z0 + t.z1) / 2]);
  for (const b of def.solids || []) pts.push([b[0], b[1], b[2]]);
  const src = pts.length ? pts : def.snaps; return [0, 1, 2].map((k) => src.reduce((a, p) => a + p[k], 0) / src.length);
}
// (the most ground a piece fills under itself; how near under a floor's footprint, somewhere, the land must come for the
// floor to count as laid on the ground and have it raised to it; a wall's width)
const FILL_MAX = 2.5, DECK = 0.7, WALL_W = 3;
const toWorld = (pos, rot, l, out = new THREE.Vector3()) => { const c = Math.cos(rot), s = Math.sin(rot); return out.set(pos.x + l[0] * c + l[2] * s, pos.y + l[1], pos.z - l[0] * s + l[2] * c); };

export class Build {
  constructor(g) {
    this.g = g; this.placed = []; this.grid = new Map(); this.seq = 0; this.sel = null; this.rot = 0; this.ghost = null; this.ghostDef = null;
    this.dirty = new Set(); this.moved = []; this.spilt = new Map(); this.version = 0;   // (support to settle again round these, recompute; what fell, to drop)
    this.home = new Home(g, this);   // (comfort, rest, smoke, weathering)
    this.pieces = [{ id: 'repair', name: 'Repair', cat: 'Tools', icon: 'repair', mats: {}, desc: 'Hit a damaged piece with the hammer to mend it.' }, ...PIECES.filter((p) => !p.variant)];   // (a roof top's other widths are its own: pieces.js PEAKS)
    this.meshes = []; this.lights = []; this.batches = new Batches(g.scene); FIRE_SHADOW.built = (at, R) => this.batches.casters(at, R);
    // (where the pieces drawn by their batches stand: their own meshes are only aimed at, and walking them all, thousands of
    // them in a big base, to work out places that never change took milliseconds of every frame; dress sets each one's)
    this.still = new THREE.Group(); this.still.name = 'built, still'; this.still.visible = false; this.still.updateMatrixWorld = () => {}; g.scene.add(this.still);
    loadKit(PIECES).then(() => { for (const p of this.placed) this.dress(p); if (this.ghost) { const keep = this.ghost.visible; this.g.scene.remove(this.ghost); this.makeGhost(this.ghostDef); this.ghost.visible = keep; }
      // (the RPGPP pieces are offered only where its models are: the kit's window wall is one of them, so if that came,
      // so can they; a copy of the game without the packs goes on with our own pieces, crafting.js list)
      this.packOn = !!PIECE.wallWindow?.meshes; if (this.packOn) this.g.crafting?.discover(true); });   // (the kit's models replace the carved look)
    this.packOn = false; this.rings = new Map();
    this.tint = false; this.chest = null;
    this.buildChestPanel();
    // (a vegetation cell streaming in loses what grows under your buildings before its colliders are made: bareCell)
    const veg = g.veg, was = veg?.onCell; if (veg) veg.onCell = (key, items, cx, cz) => { if (items) this.bareCell(items, cx, cz, this.clearsNear(cx, cz)); was?.(key, items, cx, cz); };
    if (g.pickups) g.pickups.under = (x, z, y) => this.covers(x, z, y);
  }
  piece(id) { return id === 'repair' ? this.pieces[0] : PIECE[id]; }
  get active() { return !!this.sel && this.hammer; }
  // the hammer in hand and in use: not while asleep, getting up or under the night's shot (acts.js held), when its aim,
  // ghost, support colours and prompts are put away
  get hammer() { return this.g.equippedTool('build') && !this.g.acts?.held; }
  // no piece in your hands any more
  stop() { this.sel = null; if (this.ghost) this.g.scene.remove(this.ghost); this.ghost = null; this.preview(null); }
  select(id) { this.sel = id; if (this.ghost) { this.g.scene.remove(this.ghost); this.ghost = null; } this.preview(null); if (id !== 'repair') { this.makeGhost(PIECE[id]); this.look(PIECE[id]); } this.g.hud.toast(`${this.piece(id).name}: <span class="kbd">LMB</span> place · <span class="kbd">R</span> turn · <span class="kbd">Q</span> ${this.free ? 'snap again' : 'free placement'} · <span class="kbd">MMB</span> remove · <span class="kbd">RMB</span> menu`); }
  // a pack's piece's model, loaded the first time it's wanted: then whatever stands of it and the ghost take it on
  look(def) {
    if (!def?.pack || def.meshes || def.looked) return; def.looked = true;
    loadPackLook(def).then(() => { if (!def.meshes) return; for (const p of this.placed) if (p.def === def) this.dress(p); if (this.ghost && this.ghostDef === def) { const keep = this.ghost.visible; this.g.scene.remove(this.ghost); this.makeGhost(def); this.ghost.visible = keep; } });
  }
  makeGhost(def) {
    const grp = new THREE.Group(); this.ghostParts(grp, def);
    this.ghost = grp; this.ghostDef = def; this.ghostShows = def; this.g.scene.add(grp);
  }
  // the ghost drawn as another piece than the one chosen (a roof top at the width of the opening aimed into: opening), or
  // as the chosen one again
  ghostAs(def) {
    if (this.ghostShows === def) return; this.ghostShows = def; this.look(def);
    this.ghost.clear(); this.ghostParts(this.ghost, def);
  }
  // (each part, and its twin that writes its depth: ghostDepth)
  ghostParts(grp, def) { for (const { geo } of def.build()) { const m = new THREE.Mesh(geo, ghostOk), z = new THREE.Mesh(geo, ghostDepth); m.renderOrder = 5; z.renderOrder = GHOST_Z; z.userData.depth = true; grp.add(m, z); } }
  // ---- spatial index of placed pieces (8 m cells)
  index(p, add) { const k = Math.floor(p.pos.x / G) + ',' + Math.floor(p.pos.z / G); if (add) (this.grid.get(k) || this.grid.set(k, []).get(k)).push(p); else { const a = this.grid.get(k); if (a) a.splice(a.indexOf(p), 1); } }
  *near(x, z, r) { const x0 = Math.floor((x - r - 5) / G), x1 = Math.floor((x + r + 5) / G), z0 = Math.floor((z - r - 5) / G), z1 = Math.floor((z + r + 5) / G); for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const a = this.grid.get(i + ',' + j); if (a) yield* a; } }
  // ---- surfaces: the highest top under (x, z) no higher than y + step; used to stand on floors, stairs and roofs
  topY(p, t, lx, lz) {
    if (lx < Math.min(t.x0, t.x1) || lx > Math.max(t.x0, t.x1) || lz < Math.min(t.z0, t.z1) || lz > Math.max(t.z0, t.z1)) return null;
    const y = t.y !== undefined ? t.y : t.y0 + ((lz - t.z0) / (t.z1 - t.z0)) * (t.y1 - t.y0); return p.pos.y + y;
  }
  floorAt(x, z, y, step = 0.6) {
    let best = -Infinity;
    for (const p of this.near(x, z, 6)) { if (!p.def.tops) continue; const [lx, lz] = toLocal(p, x, z); for (const t of p.def.tops) { const ty = this.topY(p, t, lx, lz); if (ty !== null && ty <= y + step && ty > best) best = ty; } }
    return best;
  }
  underRoof(pos, above = 1.0) {
    for (const p of this.near(pos.x, pos.z, 8)) { if (!p.def.roof) continue; const [lx, lz] = toLocal(p, pos.x, pos.z); for (const t of p.def.tops) { const ty = this.topY(p, t, lx, lz); if (ty !== null && ty > pos.y + above) return true; } }
    return false;
  }
  // Sheltered: under a roof you built or one of the island's old ones (a house in the town, the farmhouse, a cave's rock:
  // structures.js), which is what a bed, a workbench and a fire in the rain need (tester, 20 Nov: a workbench in the
  // abandoned house wouldn't work, as only roofs you'd built counted). An old roof's hole doesn't shelter until patched.
  sheltered(pos, above = 1.0) { return this.underRoof(pos, above) || !!this.g.structures?.underRoof(pos, above); }
  // whether a fire has a roof over it: asked again when something is built or falls, and once a second besides (an old
  // roof may be patched or broken), not every frame for each of a camp's fires while it rains
  roofed(p) {
    const now = performance.now(); if (p.roofV !== this.version || !(now - p.roofT < 1000)) { p.roofV = this.version; p.roofT = now; p.roof = this.sheltered(p.pos.clone().setY(p.pos.y + 0.5), 0.8); }
    return p.roof;
  }
  nearStation(type, pos, r) { let best = null, bd = r; for (const p of this.near(pos.x, pos.z, r)) if (p.def.station === type) { const d = p.pos.distanceTo(pos); if (d < bd) { bd = d; best = p; } } return best; }
  // Whether a piece may be built, taken down or mended at pos: a workbench within BENCH_R of it, for the pieces that need
  // one (pieces.js needs; the distance in three dimensions, as Valheim measures it), or Free build on
  inReach(def, pos) { return !def.needs || !!this.g.S.freeBuild || !!this.nearStation(def.needs, pos, BENCH_R); }
  nearFire(pos, r = 6) { for (const p of this.near(pos.x, pos.z, r)) if ((p.def.fire || p.def.torch) && p.state.lit && p.pos.distanceTo(pos) < (p.def.fire ? r : 3)) return p; return null; }
  // Distance from a to b to the first building surface in between (null if clear): keeps the camera inside rooms
  rayBlock(a, b) {
    if (!this.placed.length) return null;
    const d = b.clone().sub(a), len = d.length(); _ray.set(a, d.normalize()); _ray.far = len;
    const near = []; for (const p of this.near(a.x, a.z, len + 4)) for (const m of p.inner.children) near.push(m);
    const h = near.length ? _ray.intersectObjects(near, false) : []; return h.length ? h[0].distance : null;
  }
  // ---- placing
  // (ground: the land the ray is marched against; furniture, fires and the bench stand on the ground as the buildings
  // shape it, groundAt, else they float or sink beside a floor's cut or a wall's bank)
  aim(ground = heightAt) {
    _ray.setFromCamera({ x: 0, y: 0 }, camera); _ray.far = 30;
    const hits = _ray.intersectObjects(this.meshes, false); let best = hits[0] ? { p: hits[0].point.clone(), n: hits[0].face?.normal.clone().transformDirection(hits[0].object.matrixWorld), piece: hits[0].object.userData.piece, d: hits[0].distance } : null;
    // terrain: march the ray
    const o = _ray.ray.origin, dir = _ray.ray.direction; let prev = 0;
    for (let t = 0.5; t < (best ? best.d : 30); t += 0.25) { _v.copy(o).addScaledVector(dir, t); if (_v.y < ground(_v.x, _v.z)) { let a = prev, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; _v.copy(o).addScaledVector(dir, m); if (_v.y < ground(_v.x, _v.z)) b = m; else a = m; } _v.copy(o).addScaledVector(dir, b); best = { p: _v.clone(), n: new THREE.Vector3(0, 1, 0), terrain: true, d: b }; _v.y = ground(_v.x, _v.z); best.p.y = _v.y; break; } prev = t; }
    return best;
  }
  snapsOf(def, pos, rot) { return def.snaps.map((s) => toWorld(pos, rot, s)); }
  placeGhost() {
    const def = this.ghostDef; let a = this.aim(def.equip ? groundAt : heightAt); this.ghostAs(def);
    // aiming at open sky (say, into the gap between two roof panels): structural pieces still snap along the line of aim
    // (and a roof panel the line passes through, all the way out to the hero's reach past where he stands: tX)
    if (!a) { if (def.equip) { this.ghost.visible = false; this.preview(null); return null; } a = { p: _ray.ray.origin.clone().addScaledVector(_ray.ray.direction, 9), d: 9, air: true }; }
    this.ghost.visible = true;
    let pos = a.p.clone();
    // a cooking stand goes right over a campfire: aim at the fire, or close to it, and it settles over it
    if (def.cook) {
      const fire = a.piece?.def.fire ? a.piece : [...this.near(pos.x, pos.z, 2)].find((p) => p.def.fire && Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < 1.2);
      if (fire) {
        this.ghost.position.copy(fire.pos); this.ghost.rotation.y = fire.rot; this.lastSnap = null;
        const why = this.invalid(def, fire.pos, fire.rot, true, a); this.paint(why);
        return { pos: fire.pos.clone(), rot: fire.rot, why, snapped: true };
      }
    }
    // The line of aim, from about where the hero stands to where it lands. Snap spots are judged by how close the piece
    // would sit to this line, not to the point it lands on: aim into a gap and the line passes through the gap and lands
    // on whatever is behind, but the piece you want is still right on it.
    // How near the line passes is judged as the player sees it, by the angle off the crosshair: a spot a metre off the line
    // 10 m out sits close by the crosshair, one half a metre off it just in front of the camera far from it (with the
    // camera pulled in against a wall, the line starts at the hero's head and passed close by whatever stood beside him,
    // so the piece snapped there, in front of him, wherever he looked: the user, Dec). off: the distance from the line,
    // grown for a spot nearer the camera than LINE_NEAR (seen as it would be at that distance)
    const o = _ray.ray.origin, dir = _ray.ray.direction, t0 = Math.max(0, _v.copy(this.g.player.pos).sub(o).dot(dir) - 1.5), t1 = Math.max(t0, a.d ?? o.distanceTo(a.p));
    const onLine = (q) => { const t = Math.min(t1, Math.max(t0, _v.copy(q).sub(o).dot(dir))), raw = _v.copy(o).addScaledVector(dir, t).distanceTo(q); return { off: raw * Math.max(1, LINE_NEAR / Math.max(t, 0.3)), raw, t }; };
    const centre = def.centre ||= centreOf(def), _c = new THREE.Vector3();
    // a door goes only into a door frame: aim at the frame (or through its opening) and it settles in, hinged on the side
    // your turn chooses; anywhere else it's refused, so it can never hang in the air off a corner
    if (hung(def)) {
      let frame = a.piece && fill(def, frameOf(a.piece.def)) ? a.piece : null, bd = 1.1;
      if (!frame) for (const p of this.near(this.g.player.pos.x, this.g.player.pos.z, REACH + 4)) { const fr = frameOf(p.def); if (fill(def, fr)) { const off = onLine(toWorld(p.pos, p.rot, [fr.ox, 1.15, 0])).off; if (off < bd) { bd = off; frame = p; } } }
      let dpos = pos, drot = this.rot, why = 'Doors go in a door frame';
      if (frame) { const fr = frameOf(frame.def), flip = Math.abs(Math.atan2(Math.sin(this.rot - frame.rot), Math.cos(this.rot - frame.rot))) > Math.PI / 2; drot = frame.rot + (flip ? Math.PI : 0); dpos = toWorld(frame.pos, frame.rot, [fr.ox + (flip ? 1 : -1) * (fr.ow / 2), 0, 0]); why = this.invalid(def, dpos, drot, true, a); }
      this.ghost.position.copy(dpos); this.ghost.rotation.y = drot; this.lastSnap = null; this.paint(why);
      return { pos: dpos.clone(), rot: drot, why, snapped: !!frame };
    }
    if (this.free && !(def.free && def.pack?.tpl === 'deco')) return this.placeFree(def, a);
    // A roof top goes only into an opening between two slopes, the one the crosshair is in, at the width that fills it;
    // a roof panel or a ridge aimed into one that a top closes becomes that top (the user, Dec: with the top of the wrong
    // width, or a panel, aimed into the gap, the ghost went down onto the walls' tops)
    const topDef = def.peak ? PIECE[def.variant || def.id] : isPanel(def) || (def.ridge && !def.peak) ? topOf(def.roofPitch, def.shingle) : null;
    if (topDef && !def.equip) {
      // (a panel offers it only for an opening it would reach past the middle of, so courses still stack up a wide one)
      const op = this.opening(topDef, a, o, dir, def.peak ? 0 : isPanel(def) ? -2 * Math.min(...def.snaps.map((q) => q[2])) - 0.01 : Infinity);
      if (op || def.peak) {
        if (!op) { this.ghost.visible = false; this.preview(null); this.lastSnap = null; return { pos: a.p.clone(), rot: this.rot, why: 'Aim into the gap along the top of a roof', snapped: false, hidden: true }; }
        this.ghostAs(op.def); this.ghost.position.copy(op.pos); this.ghost.rotation.y = op.rot; this.lastSnap = null; this.aligned = true;
        const why = op.why || this.invalid(op.def, op.pos, op.rot, true, a); this.paint(why); this.preview(null);
        return { pos: op.pos.clone(), rot: op.rot, why, snapped: true, def: op.def, offered: op.def !== def && !def.peak };
      }
    }
    // a trim (a pack's window, shutter, ornament, handrail: def.free) goes where you aim on what's built, its back against
    // the face you aim at, or standing on a top; on the ground too. It doesn't snap
    if (def.free && def.pack?.tpl === 'deco') {
      const s = def.solids[0], up = !a.n || Math.abs(a.n.y) > 0.5, back = !up && a.piece;
      let frot = this.rot; if (back) { _n.copy(a.n).setY(0).normalize(); frot = Math.atan2(_n.x, _n.z); } else if (a.piece) frot = a.piece.rot + Math.round((this.rot - a.piece.rot) / (Math.PI / 8)) * (Math.PI / 8);
      const fpos = back ? a.p.clone().addScaledVector(_n, s[5] / 2 + 0.01) : a.p.clone().setY(a.p.y + s[4] / 2);
      this.aligned = !!a.piece; this.ghost.position.copy(fpos); this.ghost.rotation.y = frot; this.lastSnap = null;
      const why = a.air ? 'Aim at your building' : this.invalid(def, fpos, frot, true, a); this.paint(why); this.preview(null);
      return { pos: fpos, rot: frot, why, snapped: true };
    }
    // Only structural pieces are snap anchors: never the workbench, campfire, bed, chest or other furniture. Equipment
    // itself doesn't snap at all; it goes where you aim.
    const structural = (p) => !p.def.equip, snapping = !def.equip;
    // near a structure, turn with its grid: the ghost takes the nearest quarter-turn to your chosen angle, relative to
    // the piece you're aiming at (or the nearest piece)
    let rot = this.rot, anchor = snapping && a.piece && structural(a.piece) ? a.piece : null;
    // (furniture set on a floor, a rug or a table is squared with it, in the eighth turns it turns by: a table in a turned
    // house lines up)
    if (def.equip && a.piece?.def.tops) { rot = a.piece.rot + Math.round((this.rot - a.piece.rot) / (Math.PI / 8)) * (Math.PI / 8); }
    // (or the piece nearest the line of aim: aim at the ground just past a floor and you still mean to line up with it)
    if (snapping && !anchor) { let bd2 = 4; const P = this.g.player.pos; for (const p of this.near(P.x, P.z, REACH + 4)) { if (!structural(p)) continue; const d = Math.min(p.pos.distanceTo(pos), onLine(p.pos).off); if (d < bd2) { bd2 = d; anchor = p; } } }
    if (anchor) rot = anchor.rot + Math.round((this.rot - anchor.rot) / (Math.PI / 2)) * (Math.PI / 2);
    this.aligned = !!anchor;
    // (a roof patch near a hole in an old house's roof lies the way that roof's slope runs: the hole's edges, by the one nearest the aim)
    const holes = def.patch ? (this.g.structures?.anchorsNear(this.g.player.pos.x, this.g.player.pos.z, REACH + 4) || []).filter((s) => onLine(s).off < 6).sort((a, b) => onLine(a).off - onLine(b).off) : [];
    if (holes.length) { rot = holes[0].rot; this.aligned = true; }
    // snap: try putting each of the ghost's points on each point of what's built nearby, and score each placement by how
    // near its own reference point (a wall's foot, a roof panel's lower edge, a floor's middle) comes to where you aim,
    // lining up more points only breaking near-ties; then take the best one that's actually allowed
    // (kin: points on pieces of this same kind, or roof panels of the same pitch, ours or a pack's: the user, Dec, a thatch
    // panel put between a pack's shingle panel and another wouldn't fill the gap)
    // (each point once, though the corner four pieces share is a point of each of them, and in a hash by where it is, so
    // asking whether a point lies on one is a lookup, not a walk through them all: in a big base the walk, for every
    // point of every spot tried, cost up to 11 ms a frame; review, Dec)
    const local = snapping ? def.snaps : [], targets = new SnapSet(), kin = new SnapSet(), kinOf = (q) => q.id === def.id || (isPanel(def) && isPanel(q) && Math.abs(q.roofPitch - def.roofPitch) < 0.02);
    if (snapping) { const P = this.g.player.pos; for (const p of this.near(P.x, P.z, REACH + 4)) if (structural(p)) { const k = kinOf(p.def); for (const s of p.snaps) if (onLine(s).raw < 6) { targets.add(s); if (k) kin.add(s); } } }
    for (const s of holes) { targets.add(s); kin.add(s); }   // (and snaps to their edges, as if into a gap between its own kind)
    // a flat piece aimed at the face of a wall or post (a floor laid off the top of a wall) comes out toward you, half a
    // tile back along your aim, rather than straddling the wall
    const flatAim = a.n && Math.abs(a.n.y) < 0.5 ? pos.clone().addScaledVector(_v.set(dir.x, 0, dir.z).normalize(), -0.75) : pos;
    const sloped = !def.aimAt && (def.tops || []).some((t) => t.y === undefined && t.y0 !== t.y1);   // (roof panels: see the gap rule below)
    // fences and stockades aimed at the ground follow the ground: they join the last one end to end across the ground,
    // whatever its height, and each stands on the ground where it is (so a fence line runs up a hill, not into it)
    const onGround = kindOf(def) === 'Fences' && a.terrain;
    const cands = [];
    // (against a structure a quarter turn is tried too, but it only wins if it's clearly where you aim)
    // (and a roof panel turned about, which can only win by filling a gap between two of its kind exactly: aimed into one,
    // it goes in whichever way it was turned)
    // (tFront: where the line passes in front of the hero, past the camera pulled in by him: a panel it crosses nearer
    // than that would hang about his head)
    const lowY = Math.min(...local.map((l) => l[1])), lows = local.filter((l) => l[1] === lowY).length, heroT = _v.copy(this.g.player.pos).sub(o).dot(dir), flip = rot + Math.PI, tFront = Math.max(t0, 1.5, heroT + 0.5), tX = a.air ? Math.max(t1, heroT + REACH) : t1;
    // (a spot is tried once: the same spot from another pair of points, kept or not, isn't scored again; tried)
    const tried = new SnapSet(0.02);
    for (const [r2, pen] of anchor ? [[rot, 0], [rot + Math.PI / 2, 2.5], [rot - Math.PI / 2, 2.5], ...(sloped ? [[flip, 2.5]] : [])] : [[rot, 0]]) {
      const c = Math.cos(r2), sn = Math.sin(r2);
      for (const s of targets.list) for (const l of local) {
        const cand = new THREE.Vector3(s.x - (l[0] * c + l[2] * sn), s.y - l[1], s.z - (-l[0] * sn + l[2] * c));
        // (where the line passes through a sloped piece; without that, no gap and nothing passed through, and a spot already
        // too far from the aim, by the least the rule below can make of it, goes without the rest: most of them, in a big base)
        const x = sloped ? crossT(def, cand, r2, o, dir) : null;
        if (x === null) {
          if (r2 === flip) continue;
          const at = def.ref ? toWorld(cand, r2, def.ref) : cand, L = onLine(at), near = Math.max(0, 3 - (t1 - L.t));
          if ((onGround ? Math.min(Math.hypot(at.x - pos.x, at.z - pos.z), def.gate ? L.off + near : Infinity) : Math.min(flatReach(def, at, r2, flatAim), 2 * L.off + near)) > 1.7) continue;
        }
        if (tried.find(cand.x, cand.y, cand.z, (q) => q.rot === r2 && (q.kept ? q.pos.distanceTo(cand) < 0.02 : q.pos.distanceToSquared(cand) < 1e-12))) continue;
        const was = { pos: cand, rot: r2, kept: false }; tried.add(cand, was);
        let match = 0, kins = 0, eaves = 0; for (const m of local) { const wx = cand.x + m[0] * c + m[2] * sn, wy = cand.y + m[1], wz = cand.z - m[0] * sn + m[2] * c; if (targets.near(wx, wy, wz)) { match++; if (m[1] === lowY) eaves++; } if (kin.near(wx, wy, wz)) kins++; }
        // Filling a gap between roof panels (a sloped piece between two others, four points shared with them):
        // aim into the gap and the line passes through where the piece belongs and lands on whatever is behind, so if it
        // passes right through, well before it lands, that spot wins (nearest first)
        const gap = kins >= 4 && x !== null && x > tFront && x < tX - 0.6 && !this.blocked(def, cand, r2);
        // (and any roof panel the line passes through before it lands, or where it lands, is under the crosshair: the
        // panel's lower edge, which it snaps by, may lie a couple of metres down the slope from where you aim, past the
        // reach of the rule below; the user, Dec: a thatch panel aimed into a gap two panels wide, beside a gable or on
        // along a row didn't snap. The nearer of two such, and the one lined up with more, wins; not a lean-to with its eave
        // on the ground or a floor on it, which the line from inside a house up into its roof crossed first; and not just in
        // front of a piece the line lands on, where you aim at that piece, and the rule below goes by where it lands; and
        // only one whose lower edges rest on what's built, at two thirds of their points (and two at least): a Viking roof
        // hanging half off the front of its house base, one eave in the air, crossed the line before it landed on the
        // base's edge)
        const through = !gap && eaves >= Math.max(2, Math.ceil((lows * 2) / 3)) && x !== null && x > tFront && x < tX - (a.air ? 0 : a.piece ? 1.5 : 0.6) && !this.lowSnap(def, cand, r2, true);
        if (r2 === flip && !gap) continue;
        // (aim just over the top of a wall and the line grazes it, then lands on the far wall: a reference point the line
        // passes close by, metres before it lands, counts as where you aimed; smoothly, so the ghost never jumps between
        // two spots as the aim moves a hair, and near where the line lands only the landing point counts)
        // (a gate is aimed with its middle, not its hinge: def.ref; and aimed through the gap it fills, at the ground beyond,
        // by the line of aim passing through it as well)
        // (and a spot the line passes far short of where it lands counts less as it gets further, unless the piece there
        // bridges a gap, held at two points or more (a beam across two posts, a gate in a fence): aimed at the ground 12 m
        // off, a wall snapped by its foot to the corner of a floor 6 m short of it, under the line, was taken for it; LINE_FAR)
        const at = def.ref ? toWorld(cand, r2, def.ref) : cand, L = onLine(at), near = Math.max(0, 3 - (t1 - L.t)) + (match < 2 ? LINE_FAR * Math.max(0, t1 - L.t - 4) : 0);
        let d = onGround ? Math.min(Math.hypot(at.x - pos.x, at.z - pos.z), def.gate ? L.off + near : Infinity) : Math.min(flatReach(def, at, r2, flatAim), 2 * L.off + near);
        const dx = through ? 0.3 + 0.15 * _c.copy(o).addScaledVector(dir, x).distanceTo(midOf(def, cand, r2)) : Infinity; if (dx < d) d = dx;   // (the one centred nearer where the line passes)
        // (stairs aimed by their top end come down toward you from there; aimed by their foot, they climb away from you)
        if (def.aimAt) { const mid = toWorld(cand, r2, centre), away = (mid.x - pos.x) * dir.x + (mid.z - pos.z) * dir.z > 0, top = toWorld(cand, r2, def.aimAt[1]).distanceTo(pos) < cand.distanceTo(pos); if (top === away) d += 0.5; if (!top && cand.y - this.g.player.pos.y > 1.5) d += 0.8; }   // (and from below, stairs that bring you up to what you aim at, not ones starting up there)
        // (a wall sunk deep in the land, as a row going downhill snapped a storey lower, loses to one standing on it)
        if (kindOf(def) === 'Walls' && !def.door) d += Math.max(0, heightAt(cand.x, cand.z) - cand.y - 0.6) * 1.5;
        if (!gap && d > 1.7) continue;
        // (a sloped piece whose eave rests on nothing, hanging by its top from another's or from a wall's top, is seldom
        // what's meant: aimed past the spot where a course belongs, the line ran on by its eave, which it is aimed with,
        // and it won over the course the line passed through)
        const hangs = sloped && eaves < Math.min(2, lows) ? HANG : 0;
        cands.push({ pos: cand, rot: r2, score: (gap ? -100 + x : d) - 0.3 * (match - 1) + pen + hangs, x: through && d === dx ? x : null }); was.kept = true;
      }
    }
    // (of the panels the line passes through, the nearest is the one seen under the crosshair: one further on loses 0.3 a
    // metre, so it has to line up with a good deal more to win)
    let xMin = Infinity; for (const q of cands) if (q.x !== null && q.x < xMin && !this.blocked(def, q.pos, q.rot)) xMin = q.x;   // (q.x: where the line passes through it, if that won it its score)
    for (const q of cands) if (q.x !== null && xMin < Infinity) q.score += 0.3 * Math.max(0, q.x - xMin);
    cands.sort((x, y) => x.score - y.score);
    // keep the snap we had while it's still among the good ones, so the ghost doesn't flicker between near-equal spots
    const last = this.lastSnap, keep = last && cands.find((q) => q.pos.distanceTo(last.pos) < 0.02 && Math.abs(q.rot - last.rot) < 0.01 && q.score <= (cands[0]?.score ?? 0) + 0.6);
    let best = null;
    if (keep && !this.blocked(def, keep.pos, keep.rot)) best = keep;
    else for (const q of cands) if (!this.blocked(def, q.pos, q.rot)) { best = q; break; }   // (all of them: near a big house the first few can all be taken)
    if (!best && cands.length) best = cands[0];   // nothing free: show the best one (it will be red)
    this.lastSnap = best;
    // (aimed at open sky with nothing to snap to, no ghost, Valheim's way: it hung 9 m out in the air, red)
    if (!best && a.air) { this.ghost.visible = false; this.preview(null); return null; }
    if (best) { pos = best.pos.clone(); rot = best.rot; if (onGround) pos.y = Math.min(...def.snaps.map((l) => { const w = toWorld(pos, rot, l); return heightAt(w.x, w.z); })); }
    // a floor laid on the ground sits on its highest corner, so the ground doesn't poke up through it
    else if (a.terrain && kindOf(def) === 'Floors' && def.tops) { const t = def.tops[0]; let top = -1e9; for (const [lx, lz] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1], [0, 0]]) { const w = toWorld(pos, rot, [lx, 0, lz]); top = Math.max(top, heightAt(w.x, w.z)); } pos.y = top + 0.03; }
    this.ghost.position.copy(pos); this.ghost.rotation.y = rot;
    const why = this.invalid(def, pos, rot, !!best, a); this.paint(why);
    this.preview(def, pos, rot);
    return { pos, rot, why, snapped: !!best };
  }
  // ---- Openings along the top of a roof: two slopes of one pitch facing each other across a gap, their top edges level
  // and parallel, g apart. For the roof top topDef, the opening the line of aim passes through, or nearest it within
  // a metre of its edges (the crosshair in it, on the sky through it or on a slope just by it), and the width of the top
  // that fills it: { def, pos, rot, why }, or null. Offered (a panel or a ridge offering the top, offered the widest
  // opening it may): only one the line passes right through or the crosshair is by, that a top closes
  opening(topDef, a, o, dir, offered) {
    const strict = offered > 0;
    const pitch = topDef.roofPitch, edges = [], P = this.g.player.pos;
    for (const p of this.near(P.x, P.z, REACH + 8)) {
      const d = p.def; if (!isPanel(d) || Math.abs(d.roofPitch - pitch) > 0.02) continue;
      const top = Math.max(...d.snaps.map((q) => q[1])), run = -Math.min(...d.snaps.map((q) => q[2])), xs = d.snaps.map((q) => q[0]), c = Math.cos(p.rot), sn = Math.sin(p.rot);
      edges.push({ p, c: toWorld(p.pos, p.rot, [0, top, -run]), u: new THREE.Vector3(-sn, 0, -c), al: new THREE.Vector3(c, 0, -sn), w: Math.max(...xs) - Math.min(...xs) });
    }
    const tan = Math.tan(pitch), d = new THREE.Vector3(); let best = null;
    for (const A of edges) for (const E of edges) {
      if (A === E || A.u.dot(E.u) > -0.99) continue;
      d.copy(E.c).sub(A.c); const g = d.dot(A.u), lat = d.dot(A.al);
      if (g < 0.5 || Math.abs(d.y) > 0.05 || Math.abs(lat) > (A.w + E.w) / 2 - 0.4 || Math.hypot(d.x - A.u.x * g - A.al.x * lat, d.z - A.u.z * g - A.al.z * lat) > 0.05) continue;
      const pos = A.c.clone().addScaledVector(A.u, g / 2), mid = pos.clone(); mid.y += (g / 4) * tan;
      const { dist, t } = lineSeg(o, dir, mid, A.al, 1.5);
      // (or the crosshair on either slope, a metre or so short of its top edge: from under a narrow roof, all a player sees)
      const by = [A, E].some((q) => a.piece === q.p && a.p && edgeOff(a.p, q) < 1.2);
      if (t < 0.5 || (dist > g / 2 + (strict ? 0 : 1) && !by)) continue;
      if (a.piece && a.piece !== A.p && a.piece !== E.p && a.d < t - 1.5) continue;   // (something nearer is under the crosshair)
      // (the top in the slopes' roofing: shingle between two of RPGPP's shingle slopes, thatch otherwise, whichever is held)
      const sh = !!A.p.def.shingle && !!E.p.def.shingle, fam = sh === !!topDef.shingle ? topDef : topOf(pitch, sh) || topDef;
      const fit = fam.peaks.map((id) => PIECE[id]).find((q) => Math.abs(q.peak - g) < 0.05), def = fit || PIECE[fam.peaks.at(-1)];
      if (this.blocked(def, pos, A.p.rot)) continue;   // (closed already)
      const why = fit ? null : g > def.peak ? `Too wide for one roof top (${g.toFixed(1)} m): carry the slopes on up with panels first` : `This gap is ${g.toFixed(2)} m across: a roof top closes 1.5 to 9 m, in steps of 1.5`;
      if (strict && (why || g > offered)) continue;
      const score = dist + 0.02 * t; if (!best || score < best.score) best = { def, pos, rot: A.p.rot, why, score };
    }
    return best;
  }
  // Free placement: where the aim lands, turned as you turn it, no snapping. On the ground or on top of what's built the
  // piece stands there; aimed at the face of a wall it stands out from it, its nearest side against the face, at the
  // height you aim at; aimed up at a ceiling it hangs from it. A floor laid on the ground sits on its highest corner. The
  // same rules as ever say whether it may go (held up, nothing in the way, a workbench near); it counts as built onto
  // what it touches (invalid). The ghost glides after the aim (FREE_EASE)
  placeFree(def, a) {
    // (a roof top still takes the width of the opening the crosshair is in, Dec: placed freely it kept the width it had)
    // (and aimed into the sky through a gap too wide for anything built to be near the line, it goes in the gap)
    let gap = null; if (def.peak) { const op = this.opening(PIECE[def.variant || def.id], a, _ray.ray.origin, _ray.ray.direction, 0); if (op && !op.why) { def = op.def; this.ghostAs(def); gap = op.pos; } }
    const air = this.midAir(a) || (a.air && gap ? gap.clone() : null);
    if (a.air && !air) { this.ghost.visible = false; this.freeShown = false; this.preview(null); return null; }   // (nothing under the aim, nor near it: no ghost)
    const rot = this.rot, pos = (air || a.p).clone(), b = def.bounds ||= boundsOf(def), n = a.n;
    if (air) { /* (in the air where the line passes what's built: the piece's own origin there) */ } else if (n && Math.abs(n.y) < 0.5 && !a.terrain) {
      _n.copy(n).setY(0).normalize(); const c = Math.cos(rot), sn = Math.sin(rot); let s = 0;
      for (const x of [b[0], b[1]]) for (const z of [b[4], b[5]]) s = Math.max(s, -((x * c + z * sn) * _n.x + (-x * sn + z * c) * _n.z));
      pos.addScaledVector(_n, s + 0.01); pos.y -= b[2];
    } else if (n && n.y < -0.5) pos.y -= b[3] + 0.01;
    else pos.y -= b[2];
    if (!air && a.terrain && kindOf(def) === 'Floors' && def.tops?.length === 1 && def.tops[0].y !== undefined) { const t = def.tops[0]; let top = -1e9; for (const [lx, lz] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1], [0, 0]]) { const w = toWorld(pos, rot, [lx, 0, lz]); top = Math.max(top, heightAt(w.x, w.z)); } pos.y = top + 0.03; }
    const g = this.ghost, k = 1 - Math.exp(-(this.dt ?? 1 / 60) * FREE_EASE);
    if (!this.freeShown || g.position.distanceTo(pos) > 3) { g.position.copy(pos); g.rotation.y = rot; } else { g.position.lerp(pos, k); g.rotation.y += angDiff(rot, g.rotation.y) * k; }
    this.freeShown = true; this.lastSnap = null; this.aligned = false;
    const why = this.invalid(def, pos, rot, false, a); this.paint(why); this.preview(def, pos, rot);
    return { pos, rot, why, snapped: false, def };
  }
  // Where free placement puts a piece in mid-air (the user, Dec: a piece meant for the gap between two slopes went on the
  // ground behind them, or onto one slope): when the line of aim meets nothing (the sky), or lands well beyond what's built
  // that it passes close by. Where it passes between two pieces (points of each on either side of it), the spot between
  // them, the furthest such pair along it (aimed up through a roof's opening from inside, past the walls' tops first);
  // else where it passes nearest what's built; null where it lands on what it's aimed at
  midAir(a) {
    const o = _ray.ray.origin, dir = _ray.ray.direction, P = this.g.player.pos, pts = [], pairs = [];
    for (const p of this.near(P.x, P.z, REACH + 4)) { if (p.def.equip) continue; for (const q of p.snaps) { const t = _v.copy(q).sub(o).dot(dir); if (t < 1.5) continue; const off = o.clone().addScaledVector(dir, t).sub(q); if (off.length() < 3) pts.push({ p, q, t, off }); } }
    let near = null;
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i]; if (!near || A.off.length() < near.off.length()) near = A;
      for (let j = i + 1; j < pts.length; j++) { const C = pts[j]; if (C.p !== A.p && Math.abs(C.t - A.t) < 3 && (a.air || Math.max(A.off.length(), C.off.length()) < 2) && A.off.dot(C.off) < -0.3 * A.off.length() * C.off.length()) pairs.push({ t: (A.t + C.t) / 2, s: A.off.length() + C.off.length(), at: A.q.clone().add(C.q).multiplyScalar(0.5) }); }
    }
    // (of the pairs about as far along as the furthest, the two the line passes nearest: halfway between them)
    const far = Math.max(...pairs.map((q) => q.t)), pair = pairs.filter((q) => q.t > far - 1.5).sort((x, y) => x.s - y.s)[0];
    const t = pair ? pair.t : near && near.off.length() < (a.air ? 3 : 1) ? near.t : null;
    if (t === null || (!a.air && !(a.d > t + 3))) return null;
    return pair ? pair.at : o.clone().addScaledVector(dir, t);
  }
  // the hammer's piece is up, being placed (not mending, not a menu open over it)
  get placing() { return this.hammer && !!this.sel && this.sel !== 'repair' && !!this.ghost; }
  setFree(on) {
    this.free = on; this.freeShown = false; this.lastSnap = null; this.g.sound?.('ui', { open: on, kind: 'build' });
    this.g.hud.toast(on ? 'Free placement: no snapping, the wheel turns it finely' : 'Snapping again');
  }
  // Why this placement isn't allowed (null if it is)
  invalid(def, pos, rot, snapped, a) {
    const P = this.g.player; this.lastSup = null;
    if (pos.distanceTo(P.pos) > REACH) return 'Too far away';
    if (this.sacred(pos)) return SACRED;
    if (!this.inReach(def, pos)) return NO_BENCH;
    if (!this.g.inv.has(def.mats) && !this.g.S.freeBuild) return this.g.inv.need(def.mats);   // (what's short, and by how much)
    if (hung(def) && !this.doorFrameAt(pos, rot, def)) return 'Doors go in a door frame';
    if (def.equip && !snapped && !(a.terrain || this.onTop(a))) return 'Place it on the ground or a floor';
    const w = waterAt(pos.x, pos.z); if ((def.fire || def.bed || def.chest) && w > pos.y + WET) return def.fire ? 'A fire won\'t burn in the water' : 'Not in the water';
    // (the ground across the whole footprint, not just under the aim: a bed on a steep slope stood half in the air)
    if (def.equip && a.terrain && this.footRange(def, pos, rot) > STEEP) return 'Too steep here';
    // building pieces stand on the ground or snap onto what's built (sharing a point with it): never just leaning on the
    // side of something in mid-air
    if (def.free && def.pack?.tpl === 'deco' && !a.piece && !a.terrain) return 'Aim at your building';
    // (placed freely, anything it touches holds it, as it does once built: neighbours)
    if (!def.equip && !hung(def) && !(def.free && def.pack?.tpl === 'deco') && !this.grounded(def, pos, rot) && !this.sharesPoint(def, pos, rot) && !(this.free && this.neighbours(def, pos, rot).length)) return 'Attach it to your building';
    const f = this.foot(def, pos, rot); if (f?.wall && this.gapUnder(f, rot).hi > FILL_MAX && !this.restsOn(def, pos, rot)) return 'Too high above the ground: build a wall under it first';
    const sup = this.lastSup = this.supportFor(def, pos, rot); if (sup.s < MIN_SUPPORT) return 'Nothing holds it up: build it nearer the ground or a wall';
    const tree = this.inTheWay(def, pos, rot); if (tree) return tree;
    if (this.overlaps(def, pos, rot)) return 'Something is in the way';
    const body = this.bodyIn(def, pos, rot); if (body) return body;
    if (this.duplicate(def, pos, rot)) return 'Already built here';
    if (this.throughFloor(def, pos, rot)) return 'Something is in the way';
    if (pos.y < w - 0.8) return 'Too deep in the water';   // (the sea's, the river's or the lake's: river.js)
    return null;
  }
  // Sacred ground, where nothing may be built, Valheim's way about its altars and the traders: the bosses' arenas (the
  // whole Labyrinth and the Chimera's shrine, which their fights break up anyway), the temple, Olympos's old altar and the
  // Giants' caves, each within so many metres of its middle. Free build may build there
  sacred(pos) {
    if (this.g.S.freeBuild) return false;
    const Z = (this.holy ||= [[SITES.labyrinth, LAB_R + 8], [SITES.chimera, 118], [SITES.temple, 32], [SITES.peak, 20], ...SITES.caves.map((c) => [c, 16])].filter(([s]) => s));
    return Z.some(([s, r]) => (pos.x - s.x) ** 2 + (pos.z - s.z) ** 2 < r * r);
  }
  // furniture's footing, aimed at a piece: a level top facing up (a floor, a rug, a table), not a roof's slope nor the
  // underside of a ceiling (review, Dec: a chest aimed up at one stood through the floor above it, a bed hung under one,
  // and both sat half sunk in a roof)
  onTop(a) {
    const p = a.piece; if (!p?.def.tops || !a.n || a.n.y < 0.7) return false;
    const [lx, lz] = toLocal(p, a.p.x, a.p.z);
    return p.def.tops.some((t) => t.y !== undefined && Math.abs(p.pos.y + t.y - a.p.y) < 0.2 && lx > Math.min(t.x0, t.x1) - 0.1 && lx < Math.max(t.x0, t.x1) + 0.1 && lz > Math.min(t.z0, t.z1) - 0.1 && lz < Math.max(t.z0, t.z1) + 0.1);
  }
  // Someone where the piece's body would stand: the hero or a creature (their bodies upright cylinders, as they collide)
  bodyIn(def, pos, rot) {
    const A = rects(def.solids, pos, rot, 0.15, 'solid'); if (!A.length) return null;
    const hit = (q, r, h) => A.some((b) => b.y1 > q.y && b.y0 < q.y + h && rectOut(b, q.x, q.z) < r);
    const P = this.g.player; if (!P.dead && hit(P.pos, HERO_R, P.tall)) return 'You are standing in the way';
    for (const c of this.g.creatures?.list || []) if (!c.dead && !c.gone && Math.abs(c.pos.x - pos.x) < 16 && Math.abs(c.pos.z - pos.z) < 16 && hit(c.pos, c.T.r, c.T.h)) return `A ${c.T.name.toLowerCase()} is in the way`;
    return null;
  }
  // (a snap point of this placement on one of what's built)
  sharesPoint(def, pos, rot) { const near = [...this.near(pos.x, pos.z, 8)]; return this.snapsOf(def, pos, rot).some((m) => near.some((p) => p.snaps.some((q) => q.distanceTo(m) < 0.05))); }
  paint(why) { const s = this.lastSup, m = why ? ghostBad : !s || s.grounded || s.s > 0.7 ? ghostOk : s.s > 0.4 ? ghostMid : ghostWeak; for (const c of this.ghost.children) if (!c.userData.depth) c.material = m; }
  // how far the ground rises and falls across a piece's footprint (its body's corners and middle, else a metre round it)
  footRange(def, pos, rot) {
    const b = def.solids?.[0] || [0, 0, 0, 1, 0, 1]; let lo = Infinity, hi = -Infinity;
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const w = toWorld(pos, rot, [b[0] + (u * b[3]) / 2, 0, b[2] + (v * b[5]) / 2], _v), h = groundAt(w.x, w.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return hi - lo;
  }
  // A tree's trunk or a rock where the piece's body would stand (walls, posts and furniture: floors and roofs, which have
  // no body, still go over them, and building round a tree stays your choice). Felled trees, and the slots the layout
  // left empty, have no collider. And the island's old buildings (structures.js: walls, columns, the caves' rock, rubble),
  // which a wall went straight through (review, Dec); a roof patch sits on its old roof by design
  inTheWay(def, pos, rot) {
    const A = rects(def.solids, pos, rot, 0.15, 'solid'); if (!A.length) return null;
    for (const c of this.g.colliders?.near(pos.x, pos.z, 6) || []) {
      const site = !!c.ref?.site && !def.patch, sp = c.ref?.cx !== undefined ? SPECIES[c.ref.sp] : null; if ((!site && (!sp || (sp.res !== 'tree' && sp.res !== 'rock'))) || !(c.r > 0)) continue;
      const y0 = c.y ?? -1e9, y1 = c.h !== undefined ? y0 + c.h : 1e9;
      for (const r of A) {
        if (r.y1 <= y0 || r.y0 >= y1) continue;
        const dx = c.x - r.x, dz = c.z - r.z, cs = Math.cos(r.rot), sn = Math.sin(r.rot), u = Math.abs(dx * cs - dz * sn) - r.hx, v = Math.abs(dx * sn + dz * cs) - r.hz;
        if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) < c.r) return site ? 'Something is in the way' : sp.res === 'tree' ? 'A tree is in the way' : 'A rock is in the way';
      }
    }
    return null;
  }
  // the top of the tallest piece you've built within r of pos (for the mist's ceiling), or -Infinity
  tallestNear(pos, r) { let top = -Infinity; for (const p of this.near(pos.x, pos.z, r)) for (const b of p.boxes) top = Math.max(top, b.max.y); return top; }
  // the door frame whose opening a door at pos, rot fills (hinged at either side), if any (def: the door, which must fit
  // it; else any doorway)
  doorFrameAt(pos, rot, def) {
    for (const p of this.near(pos.x, pos.z, 4)) { const fr = frameOf(p.def); if (!fr || (def && !fill(def, fr))) continue; for (const [side, turn] of [[fr.ox - fr.ow / 2, 0], [fr.ox + fr.ow / 2, Math.PI]]) { const w = toWorld(p.pos, p.rot, [side, 0, 0]), dr = Math.atan2(Math.sin(rot - p.rot - turn), Math.cos(rot - p.rot - turn)); if (w.distanceTo(pos) < 0.05 && Math.abs(dr) < 0.05) return p; } }
    return null;
  }
  // While you aim a floor, the ground under the green tile already looks as it will once it's built (pressed down,
  // raised where it's low, the grass and flowers cleared), so the tile is never hidden in the grass; only for the eye
  // (look), so you don't walk on it, and redone only when the ghost moves to another spot. preview(null) puts it back.
  preview(def, pos, rot) {
    const f = def && this.ghost?.visible ? this.foot(def, pos, rot) : null, floor = f && !f.wall;
    const key = floor ? `${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)},${rot.toFixed(3)}` : null;
    if (key === this.previewKey) return; this.previewKey = key;
    if (!floor) { setCut('ghost', null); clearGrass('ghost', null); return; }
    setCut('ghost', { x: f.c.x, z: f.c.z, hw: f.hw, hd: f.hd, rot, y: f.y, fill: this.onGround(def, pos, rot), shape: SHAPE.floor, look: true });
    clearGrass('ghost', { x: f.c.x, z: f.c.z, hw: f.hw + 1.2, hd: f.hd + 1.2, rot });   // (a metre wider than the tile: the tall grass round it would lean over it)
  }
  // ---- Nothing grows through what you build (tester, 20 Nov: flowers poking up through new floors; reviewer, batch 9:
  // grass and flowers through floors, walls, fences and benches), Valheim's way. A piece's footprint is its surfaces and
  // solid parts, a pack's piece's model's own box with them, and for a piece with neither (a cooking stand) its carved
  // shape's box: turned rectangles, CLEAR_M wider all round (clearsOf). The grass map has no grass or flowers over them
  // GRASS_M round the footprint; the flowers, tall grass, bushes, stumps, logs, pebbles and the rest of the ground cover
  // (the vegetation's own, flora.js groundCover) reaching into them are hidden while it stands (veg.cover, not saved), and
  // all of it grows back when the piece is taken down or broken. Only where the piece comes within CLEAR_H of the ground
  // under each one: a floor on stilts high over a meadow leaves it be. Trees and rocks stay (building over them is your
  // choice); the pickups under it are hidden while it stands (covers: pickups.js asks).
  clearsOf(p) {
    if (!p.clears) { const d = p.def, k = d.pack?.box || (!d.solids?.length && !d.tops?.length && boxOf(d)), box = k ? [[(k[0] + k[1]) / 2, (k[2] + k[3]) / 2, (k[4] + k[5]) / 2, k[1] - k[0], k[3] - k[2], k[5] - k[4]]] : [];
      p.clears = [...rects(d.tops, p.pos, p.rot, -CLEAR_M, 'top'), ...rects(d.solids, p.pos, p.rot, -CLEAR_M, 'solid'), ...rects(box, p.pos, p.rot, -CLEAR_M, 'solid')]; }
    return p.clears;
  }
  clearsNear(cx, cz) { const R = []; for (const p of this.near((cx + 0.5) * CELL, (cz + 0.5) * CELL, CELL * 0.75)) R.push(...this.clearsOf(p)); return R; }
  // whether a point (on the ground at y) lies under something built
  covers(x, z, y) { for (const p of this.near(x, z, 4)) for (const r of this.clearsOf(p)) if (r.y0 < y + CLEAR_H && inRect(r, x, z)) return true; return false; }
  // A piece built (on) or gone: the grass cleared under it or let back, and the ground cover round it looked over again
  bareUnder(p, on = true) {
    const R = this.clearsOf(p), veg = this.g.veg, low = on ? R.filter((r) => r.y0 < groundAt(r.x, r.z) + CLEAR_H) : [];
    clearGrass(p.uid, low.length ? low.map((r) => ({ x: r.x, z: r.z, hw: r.hx - CLEAR_M + GRASS_M, hd: r.hz - CLEAR_M + GRASS_M, rot: r.rot, whole: true })) : null);
    if (on) this.g.harvest?.clearStumps((x, z, y) => R.some((r) => r.y0 < y + CLEAR_H && inRect(r, x, z)));   // (and a felled tree's stump, for good: review, Nov, one stood up through a floor)
    if (!veg || !R.length) return;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const r of R) { const e = r.hx + r.hz + 2; x0 = Math.min(x0, r.x - e); z0 = Math.min(z0, r.z - e); x1 = Math.max(x1, r.x + e); z1 = Math.max(z1, r.z + e); }   // (2: the widest bush's reach)
    const near = []; for (const q of this.near((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 6)) near.push(...this.clearsOf(q));   // (what else stands there: taken away, a piece leaves covered what another still stands on)
    for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      const key = cx + ',' + cz, c = veg.near.get(key); if (c?.items && this.bareCell(c.items, cx, cz, near, [x0, z0, x1, z1])) veg.onCell?.(key, c.items, cx, cz);   // (a stump's or a log's collider gone or back: the cell's made again)
    }
  }
  // The ground cover of a vegetation cell under the rectangles R hidden, and the rest shown (only what lies inside the box
  // [x0, z0, x1, z1] if given): each hidden where the piece reaches within CLEAR_M of most of its spread (veg.spread, its
  // model's reach from its foot). True if a stump or log was hidden or shown, whose collider must go or come back.
  bareCell(items, cx, cz, R, box) {
    const veg = this.g.veg; let col = false; if (!R.length && !veg.covered.size) return false;
    for (let i = 0; i < items.length / STRIDE; i++) {
      const o = i * STRIDE, sp = SPECIES[items[o]]; if (sp.res === 'tree' || sp.res === 'rock' || !(items[o + 6] > 0)) continue;
      const x = items[o + 2], y = items[o + 3], z = items[o + 4], s = veg.spread(items[o], items[o + 1]) * items[o + 6] * 0.95; if (box && (x < box[0] || x > box[2] || z < box[1] || z > box[3])) continue;
      if (veg.cover(cx, cz, i, R.some((r) => r.y0 < y + CLEAR_H && Math.abs(x - r.x) < r.hx + r.hz + s && Math.abs(z - r.z) < r.hx + r.hz + s && rectOut(r, x, z) <= s)) && sp.col) col = true;
    }
    return col;
  }
  // ---- Pieces on the ground (tester feedback, 19-20 Oct). A wall or flat floor that doesn't rest on another piece stands
  // on the ground: the earth is raised under it (and cut where it's higher: groundcut.js), so on a slope nothing hangs
  // in the air and it counts as grounded, however far along a row it is. Where the land falls more than FILL_MAX below
  // it, a wall can't go: build a wall under it first (a floor can still reach out, held up by what it's built onto).
  // footprint: the rectangle a piece stands on (centre, half sizes, level), for walls and flat floors only
  foot(def, pos, rot) {
    if (kindOf(def) === 'Walls' && !def.door) return { c: pos, hw: (def.w ?? WALL_W) / 2, hd: 0.18, y: pos.y - 0.04, wall: true };
    const ft = kindOf(def) === 'Floors' && def.tops?.length === 1 && def.tops[0].y !== undefined ? def.tops[0] : null;
    if (!ft) return null;
    return { c: toWorld(pos, rot, [(ft.x0 + ft.x1) / 2, 0, (ft.z0 + ft.z1) / 2]), hw: Math.abs(ft.x1 - ft.x0) / 2, hd: Math.abs(ft.z1 - ft.z0) / 2, y: pos.y + ft.y - 0.3, wall: false };
  }
  // the most and least the land lies below a footprint's level (sampled every ~0.75 m over it)
  gapUnder(f, rot) { const cs = Math.cos(rot), sn = Math.sin(rot), nu = Math.max(1, Math.ceil(f.hw / 0.75)), nv = Math.max(1, Math.ceil(f.hd / 0.75)); let hi = -Infinity, lo = Infinity;
    for (let i = -nu; i <= nu; i++) for (let j = -nv; j <= nv; j++) { const u = (i / nu) * f.hw, v = (j / nv) * f.hd, g = f.y - heightAt(f.c.x + u * cs + v * sn, f.c.z - u * sn + v * cs); hi = Math.max(hi, g); lo = Math.min(lo, g); }
    return { hi, lo }; }
  // whether a piece's footprint rests on another piece (a wall on a floor or on a wall below, a floor on walls)
  restsOn(def, pos, rot, self) {
    const f = this.foot(def, pos, rot); if (!f) return false;
    for (const p of this.near(pos.x, pos.z, 6)) { if (p === self) continue;
      for (const b of p.boxes) if (Math.abs(b.max.y - (f.y + 0.04)) < 0.35 || (!f.wall && Math.abs(b.max.y - (f.y + 0.3)) < 0.35)) {
        const cs = Math.cos(rot), sn = Math.sin(rot); for (let u = -f.hw + 0.15; u <= f.hw - 0.14; u += 0.3) for (const v of [-f.hd * 0.5, 0, f.hd * 0.5]) { const x = f.c.x + u * cs + v * sn, z = f.c.z - u * sn + v * cs; if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) return true; } } }
    return false;
  }
  // a piece standing on the ground (the earth is shaped to it): not resting on another piece, never too high over the land;
  // and a floor only where the land comes up close under it somewhere (DECK), as it does under one laid on the ground: a
  // deck, porch or balcony held out on walls over falling ground stays on its walls and leaves the land alone (review,
  // Nov: four floors off two walls 2.2 m up turned into a grassy mound)
  fills(f, g) { return g.hi <= FILL_MAX && (f.wall || g.lo <= DECK); }
  onGround(def, pos, rot, self) { const f = this.foot(def, pos, rot); if (!f) return false; return this.fills(f, this.gapUnder(f, rot)) && !this.restsOn(def, pos, rot, self); }
  // (a door hangs in its frame and is held by nothing else: grounded never, so it comes down with its frame)
  // (shaped: measured from the ground as built pieces shape it, raised to a wall's foot, not the land: aiming, a lean-to
  // from a wall's foot inside the house where the land lay a hand lower than the floor of it)
  lowSnap(def, pos, rot, shaped) { for (const s of def.snaps) { const w = toWorld(pos, rot, s, _v); if (w.y - (shaped ? Math.max(heightAt(w.x, w.z), groundAt(w.x, w.z)) : heightAt(w.x, w.z)) < 0.35) return true; } return false; }
  grounded(def, pos, rot, self) { if (hung(def)) return false; return this.lowSnap(def, pos, rot) || this.onSite(def, pos, rot) || this.onGround(def, pos, rot, self); }
  // The same for a piece that stands, from what was worked out once as it was placed (the land and the old houses don't
  // move: a snap point on the ground, a hole in an old roof it fills, land close enough under it to be raised to it); only
  // whether it rests on another piece is asked again
  baseOf(p) {
    if (!p.base) { const { def, pos, rot } = p, f = this.foot(def, pos, rot); p.base = hung(def) ? { solid: false, fill: false } : { solid: this.lowSnap(def, pos, rot) || this.onSite(def, pos, rot), fill: !!f && this.fills(f, this.gapUnder(f, rot)) }; }
    return p.base;
  }
  standsUp(p) { const b = this.baseOf(p); return b.solid || (b.fill && !this.restsOn(p.def, p.pos, p.rot, p)); }
  // a roof patch in a hole of an old roof (two or more of its points on the hole's edges) is held up by that house's walls
  onSite(def, pos, rot) {
    if (!def.patch) return false; const A = this.g.structures?.anchorsNear(pos.x, pos.z, 4); if (!A?.length) return false;
    let n = 0; for (const s of def.snaps) { const w = toWorld(pos, rot, s); if (A.some((q) => q.distanceTo(w) < 0.05)) n++; } return n >= 2;
  }
  // neighbours: pieces sharing a snap point, or touching (the same both ways: recompute keeps each piece's list, and adds a
  // new piece to its neighbours' lists). A door's only neighbour is its frame
  neighbours(def, pos, rot, self) {
    if (hung(def)) { const fr = this.doorFrameAt(pos, rot, def); return fr && fr !== self ? [fr] : []; }
    const mine = this.snapsOf(def, pos, rot), out = [];
    for (const p of this.near(pos.x, pos.z, 8)) {
      if (p === self) continue;
      if (hung(p.def)) { if (self && this.doorFrameAt(p.pos, p.rot, p.def) === self) out.push(p); continue; }
      if (p.snaps.some((s) => mine.some((m) => m.distanceTo(s) < 0.2))) { out.push(p); continue; }
      if (this.touch(def, pos, rot, p)) out.push(p);
    }
    return out;
  }
  boxes(def, pos, rot) {   // world AABBs of the solids and tops (rough, for touching and overlap tests)
    const out = [];
    for (const b of def.solids || []) { const c = toWorld(pos, rot, [b[0], b[1], b[2]]), ex = Math.abs(Math.cos(rot)) * b[3] / 2 + Math.abs(Math.sin(rot)) * b[5] / 2, ez = Math.abs(Math.sin(rot)) * b[3] / 2 + Math.abs(Math.cos(rot)) * b[5] / 2; out.push(new THREE.Box3(new THREE.Vector3(c.x - ex, c.y - b[4] / 2, c.z - ez), new THREE.Vector3(c.x + ex, c.y + b[4] / 2, c.z + ez))); }
    for (const t of def.tops || []) { const pts = [[t.x0, t.y ?? t.y0, t.z0], [t.x1, t.y ?? t.y1, t.z1], [t.x0, t.y ?? t.y1, t.z1], [t.x1, t.y ?? t.y0, t.z0]].map((l) => toWorld(pos, rot, l)); const bb = new THREE.Box3().setFromPoints(pts); bb.min.y -= 0.2; out.push(bb); }
    return out;
  }
  // (their real, turned outlines, grown by 6 cm: boxes squared to north and south would let a piece near a turned house
  // count as touching it while it hangs in the air)
  touch(def, pos, rot, p) {
    const A = [...rects(def.solids, pos, rot, -0.06, 'solid'), ...rects(def.tops, pos, rot, -0.06, 'top')], B = [...rects(p.def.solids, p.pos, p.rot, -0.06, 'solid'), ...rects(p.def.tops, p.pos, p.rot, -0.06, 'top')];
    for (const a of A) for (const b of B) if (rectsMeet(a, b)) return true; return false;
  }
  // Would this sit on (or half over) a piece of the same kind? Floors, roofs and beams have no body, so overlaps between
  // them are caught here: the same spot, or their surfaces overlapping by more than a sliver
  duplicate(def, pos, rot) {
    // (surfaces shrunk sideways by 0.2 m, so pieces meeting edge to edge don't count; turned with the piece, so a floor
    // at any angle leaves room for the next one beside it)
    // (one door to a doorway, whoever made it, but for the two halves of a pair hung from its two sides: review, Dec, a
    // pack's door hung in the frame with ours)
    if (hung(def)) { const fr = this.doorFrameAt(pos, rot, def), f = fr && frameOf(fr.def); if (fr) for (const p of this.near(pos.x, pos.z, 4)) if (hung(p.def) && this.doorFrameAt(p.pos, p.rot, p.def) === fr && (fill(def, f) === f.ow || fill(p.def, f) === f.ow || p.pos.distanceTo(pos) < 0.05)) return true; }
    const mine = this.snapsOf(def, pos, rot), A = rects(def.tops, pos, rot, 0.2, 'top');
    for (const p of this.near(pos.x, pos.z, 6)) {
      if (p.id !== def.id && !this.alike(def, p.def) && !this.overRoof(def, p.def)) continue;
      if (mine.every((m) => p.snaps.some((q) => q.distanceTo(m) < 0.15))) return true;
      const B = rects(p.def.tops, p.pos, p.rot, 0.2, 'top'); for (const a of A) for (const b of B) if (rectsMeet(a, b)) return true;
    }
    return false;
  }
  // (a pack's piece and another, ours or a pack's, that build alike: two floors, two roofs, not stairs. Our own pieces
  // are only ever compared with their own kind, as they always were)
  // (and not a ridge or roof top and a panel: a ridge's saddle lies over the panels' tops by design, and RPGPP's panels
  // refused ours as already built there)
  // (and any two roof panels, whatever their pitch: review, Dec, a 45° and a 26° panel shared one eave, one through the other)
  alike(a, b) { if (isPanel(a) && isPanel(b)) return true; return (a.free || b.free) && !!a.tops && !!b.tops && !a.aimAt && !b.aimAt && kindOf(a) === kindOf(b) && kindOf(a) !== 'Beams' && !!a.ridge === !!b.ridge; }
  // (a roof top over a panel or another top: it belongs in the opening between slopes, never lying on one)
  overRoof(a, b) { const roofish = (d) => !!d.roofPitch && !!d.tops && (!d.ridge || !!d.peak); return (!!a.peak || !!b.peak) && roofish(a) && roofish(b); }
  blocked(def, pos, rot) { return this.overlaps(def, pos, rot) || this.duplicate(def, pos, rot) || this.throughFloor(def, pos, rot); }
  // stairs mustn't pass through a floor (ending in the middle of one, coming up from beneath it): a floor or other
  // surface crossing the stairs anywhere between their two ends, which may rest on floors
  throughFloor(def, pos, rot) {
    if (!def.aimAt) return false;
    const rise = def.aimAt[1][1], A = rects(def.tops, pos, rot, 0.3, 'top').map((r) => ({ ...r, y0: pos.y + 0.15, y1: pos.y + rise - 0.05 }));
    for (const p of this.near(pos.x, pos.z, 6)) { if (p.def.aimAt) continue; for (const b of rects(p.def.tops, p.pos, p.rot, 0, 'top')) for (const a of A) if (rectsMeet(a, b)) return true; }
    return false;
  }
  // Only real bodies collide (walls, posts, furniture): the space under a sloped roof or over a floor doesn't count, so
  // gable ends, awnings and roofs can go in in any order
  solidBoxes(def, pos, rot) { return this.boxes({ solids: def.solids }, pos, rot); }
  overlaps(def, pos, rot) {
    if (hung(def)) return false;
    const A = rects(def.solids, pos, rot, 0.15, 'solid');   // (shrunk 0.15 m all round, and turned with each piece)
    for (const p of this.near(pos.x, pos.z, 8)) { if (hung(p.def)) continue; const B = rects(p.def.solids, p.pos, p.rot, 0.15, 'solid'); for (const a of A) for (const b of B) if (rectsMeet(a, b)) return true; }
    return false;
  }
  supportFor(def, pos, rot, self) {
    if (this.grounded(def, pos, rot)) return { s: 1, grounded: true };
    let s = 0; const me = { def, pos, mid: midOf(def, pos, rot) };
    for (const p of this.neighbours(def, pos, rot, self)) s = Math.max(s, p.support * carry(me, p));
    return { s, grounded: false };
  }
  // Where two pieces share a surface (wall tops at a corner, a panel's overhang on the one below) the depth buffer can't
  // tell them apart and they flicker. Each piece gets a small, fixed depth priority instead, so one always wins: roofs over
  // gable ends over walls over beams over floors over furniture, and pieces of one kind at right angles (walls meeting at
  // a corner) alternate.
  depthRank(def, rot) {
    const k = kindOf(def), rank = { Floors: 1, Beams: 2, Fences: 2, Walls: 3 }[k] ?? (k === 'Roofs' ? (def.roof ? 5 : 4) : 0);
    const alt = ((Math.round(rot / (Math.PI / 2)) % 2) + 2) % 2, n = rank * 2 + alt;
    return { polygonOffset: n > 0, polygonOffsetFactor: -0.12 * n, polygonOffsetUnits: -n };
  }
  // a piece's meshes, from its look (the kit's model once loaded, the carved one until then); again when the look changes.
  // Aiming always meets the carved shape, so building works the same whatever the look: with the kit's model shown, the
  // carved shape stays as an invisible target.
  dress(p) {
    const depth = this.depthRank(p.def, p.rot);
    for (const m of [...p.inner.children]) if (m.userData.piece === p || m.userData.leafOf === p) { p.inner.remove(m); m.traverse((q) => { const i = this.meshes.indexOf(q); if (i >= 0) this.meshes.splice(i, 1); }); }
    p.mats.length = 0; const kit = p.def.build() !== p.def.carved(), batched = this.batchable(p);
    // (a gate's leaves: each a group of its own at its hinge, turned about it as it opens, its parts in it: setDoor)
    const L = p.def.door?.leaves; p.leaves = L ? L.map((l) => { const grp = new THREE.Group(); grp.position.x = l.hinge; grp.rotation.y = (p.targetA ?? 0) * l.s; grp.userData.leafOf = p; p.inner.add(grp); return grp; }) : null;
    const into = (m, leaf) => { if (p.leaves && leaf !== undefined) { m.position.x = -L[leaf].hinge; p.leaves[leaf].add(m); } else p.inner.add(m); };
    for (const { geo, mat, leaf } of p.def.build()) { if (batched) { const m = new THREE.Mesh(geo, mat); m.layers.set(PIECE_LAYER); m.userData.piece = p; into(m, leaf); if (!kit) this.meshes.push(m); continue; }   // (drawn by its batch: batch.js)
      const m2 = pixelLike(wetLike(mat.clone(), mat), mat); Object.assign(m2, depth); p.mats.push(m2); const m = new THREE.Mesh(geo, m2); m.castShadow = m.receiveShadow = true; m.userData.piece = p; into(m, leaf); if (!kit) this.meshes.push(m); }
    if (kit) for (const { geo, leaf } of p.def.carved()) { const m = new THREE.Mesh(geo, proxyMat); m.visible = false; m.userData.piece = p; into(m, leaf); this.meshes.push(m); }
    // (a pack's door stretched across the doorway it hangs in, and to its height if it's near it: our own door, made to
    // our frame, is left as it is)
    if (p.def.door && p.def.pack) { const fr = this.doorFrameAt(p.pos, p.rot, p.def), f = fr && frameOf(fr.def), w = fill(p.def, f); if (w) { p.inner.scale.x = w / p.def.door.w; const ky = f.oh / p.def.door.h; if (ky > 0.75 && ky < 1.35) p.inner.scale.y = ky; } }
    this.lift(p);
    if (batched) { this.batches.add(p, p.def.build(), depth, -depth.polygonOffsetUnits, pieceMatrix(p)); this.glow(p, this.tint ? supportColor(p.support, p.grounded) : 0, this.tint ? 0.2 : 0); } else this.batches.remove(p);
    // (one with something of its own that shows, a flame or meat on a stand, stays in the world itself, as a door does)
    const home = batched && !p.def.fire && !p.def.torch && !p.def.cook ? this.still : this.g.scene; if (p.obj.parent !== home) home.add(p.obj); p.obj.updateMatrixWorld(true);
  }
  // Drawn in its cell's batches (batch.js): what stands still, not a door or a gate (they swing) nor a bed (lying in it
  // goes by its drawn shape: acts.js bedTop)
  batchable(p) { return !p.def.door && !p.def.bed && !this.noBatch; }   // (noBatch: every piece its own meshes again, to compare)
  // a piece's glow, the support's tint or the flash of what would fall: in its batch, or its own materials
  glow(p, hex, k) { if (p.slots) this.batches.tint(p, hex, k); else for (const m of p.mats) { m.emissive.setHex(hex); m.emissiveIntensity = k; } }
  // A roof piece whose eave lies on the top edge of a panel below it (a course stacked on up the slope, a roof top, ours or
  // RPGPP's) overlaps that panel's top with its eave, as thatch does, in the same plane: laid STACK m proud of it, square
  // to the slope, so its thatch lies over the other's rather than flickering through it. Asked again of what stands on a
  // panel as it's built (place)
  stackedOn(def, pos, rot) {
    if (!def.roofPitch || !def.tops || (def.ridge && !def.peak)) return false;
    const low = def.snaps.filter((s) => s[1] === 0).map((s) => toWorld(pos, rot, s));
    for (const q of this.near(pos.x, pos.z, 8)) { const d = q.def; if (!d.roofPitch || d.ridge || !d.tops) continue; const top = Math.max(...d.snaps.map((s) => s[1]));
      for (const s of d.snaps) if (s[1] === top && low.some((m) => m.distanceTo(toWorld(q.pos, q.rot, s, _v)) < 0.05)) return true; }
    return false;
  }
  lift(p) { if (p.def.roofPitch) { p.inner.position.y = this.stackedOn(p.def, p.pos, p.rot) ? STACK / Math.cos(p.def.roofPitch) : 0; if (p.slots) this.batches.move(p, pieceMatrix(p)); p.obj.updateMatrixWorld(true); } }
  place(id, pos, rot, opts = {}) {
    const def = PIECE[id]; if (!def) { console.warn('unknown piece', id); return null; }   // (a kind no longer built, in an old save)
    this.preview(null);
    const obj = new THREE.Group(); obj.position.copy(pos); obj.rotation.y = rot;
    const inner = new THREE.Group(); obj.add(inner);
    const p = { uid: opts.uid ?? (this.tag || 'pc') + this.seq++, id, def, obj, inner, pos: pos.clone(), rot, hp: opts.hp ?? def.hp, state: opts.state || {}, support: 1, grounded: false, mats: [], nb: [] };
    this.dress(p); this.look(def);
    p.snaps = this.snapsOf(def, pos, rot); p.boxes = this.boxes(def, pos, rot); p.mid = midOf(def, pos, rot);
    this.index(p, true); this.placed.push(p);
    this.addColliders(p);
    if (def.fire || def.torch) { p.state.fuel ??= def.fire ? 3 : 4; p.state.lit ??= true; this.addFlame(p); }
    if (def.chest) { p.inv = new Inventory(); p.inv.slots = new Array(def.chest[0] * def.chest[1]).fill(null); if (opts.state?.slots) p.inv.slots = opts.state.slots.map((s) => (s && ITEMS[s.id] ? s : null)); }
    if (def.cook) { p.state.cook = (p.state.cook || []).filter((c) => ITEMS[c.id]?.cook); if (p.state.cook.length) this.drawCook(p); }
    if (def.door && p.state.open) this.setDoor(p, true, true);
    if (opts.defer) return p;   // (a save loading: shaped and held up once everything stands, load)
    this.shape(p);
    // its support: it joins its neighbours (and they it), the ground round it is asked again, and it all settles
    p.grounded = this.standsUp(p); p.nb = this.neighbours(def, pos, rot, p); for (const q of p.nb) { if (!q.nb.includes(p)) q.nb.push(p); if (def.roofPitch) this.lift(q); }
    this.dirty.add(p); this.moved.push(p.pos); this.recompute();
    if (def.station && this.g.inv?.seen && !this.g.inv.seen.has('@' + def.station)) { this.g.inv.seen.add('@' + def.station); this.g.crafting?.discover(false, def.station); }   // (a bench built: its recipes are learnt)
    return p;
  }
  // The ground meets what's built on it (groundcut.js): under a floor it's always pressed down below the boards, and under
  // a floor or wall standing on the ground (onGround) it's also raised up to it. Flat floors only: stairs keep the slope
  shape(p) {
    const { def, pos, rot } = p, f = this.foot(def, pos, rot), on = f && this.onGround(def, pos, rot, p);
    if (f && (on || !f.wall)) setCut(p.uid, { x: f.c.x, z: f.c.z, hw: f.hw, hd: f.hd, rot, y: f.y, fill: on, shape: f.wall ? SHAPE.wall : SHAPE.floor });
    this.bareUnder(p); if (this.g.pickups) this.g.pickups.dirty = true;   // (nothing grows through it, and the stones under it go)
  }
  addColliders(p) {
    const list = [];
    for (const b of p.def.solids || []) {
      const [cx, cy, cz, w, h, d] = b, alongX = w >= d, len = alongX ? w : d, r = Math.min(w, d) / 2 + 0.04, n = Math.max(1, Math.ceil(len / (r * 1.5)));
      for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * (len - 2 * r); const l = alongX ? [cx + t, cy, cz] : [cx, cy, cz + t]; const wpos = toWorld(p.pos, p.rot, l); list.push({ x: wpos.x, z: wpos.z, r, y: wpos.y - h / 2, h, ref: { piece: p } }); }
    }
    this.g.colliders.addGroup(p.uid, list);
  }
  // Take a piece away. refund: taken down with the hammer, its cost back into the pack (and what a cooking stand holds);
  // else it fell or was broken, and what it was made of drops where it stood (spill). A chest's things drop either way.
  // Its neighbours lose it and their support is settled again at the next recompute
  remove(p, refund) {
    p.obj.removeFromParent(); this.batches.remove(p); this.meshes = this.meshes.filter((m) => m.userData.piece !== p); this.index(p, false); this.placed.splice(this.placed.indexOf(p), 1);
    this.g.colliders.removeGroup(p.uid); this.bareUnder(p, false); setCut(p.uid, null); if (this.g.pickups) this.g.pickups.dirty = true;
    const back = (id, n) => (refund ? this.g.give(id, n) : this.spill(id, n, p.pos)), theirs = this.holding;   // (another player's doing: what it held and was made of are theirs to drop)
    if (!theirs) for (const [id, n] of Object.entries(p.def.mats)) back(id, n);
    if (!theirs) for (const c of p.state.cook || []) back(this.cookedAs(c), 1);   // (the meat on a stand, raw, cooked or burnt as it was)
    if (p.inv && !theirs) for (const s of p.inv.slots) if (s) this.g.pickups.drop(s.id, s.n, p.pos.x + Math.random() - 0.5, p.pos.z + Math.random() - 0.5, s.dur !== undefined ? { dur: s.dur } : undefined, p.pos.y);
    if (p.flame) p.flame = null;
    if (this.chest === p) this.closeChest();
    // (the bed you wake by gone, taken down or broken: you wake where a new trial does until you sleep in another; the map
    // loses its spawn point with it)
    const S = this.g.S, bed = S?.bed; if (p.def.bed && bed && (bed.bx !== undefined ? Math.hypot(bed.bx - p.pos.x, bed.bz - p.pos.z) < 0.05 : Math.hypot(bed.x - p.pos.x, bed.z - p.pos.z) < 2.5)) S.bed = null;
    p.gone = true; this.dirty.delete(p); this.moved.push(p.pos);
    for (const q of p.nb || []) { const i = q.nb?.indexOf(p) ?? -1; if (i >= 0) q.nb.splice(i, 1); q.held = false; this.dirty.add(q); }
  }
  // ---- Support. Pieces form a graph (each keeps its neighbours, p.nb, and whether it stands on the ground of itself,
  // p.grounded); support spreads from the ground through it, losing a share at each piece (carry), and what's left with too
  // little falls. Only what a change touches is worked out again: the pieces near it asked whether they still rest on
  // another or now stand on the ground, then support spread again through the pieces joined to what changed. A placement
  // or removal in a 400-piece base cost 120 ms when every piece was redone each time (review, Nov); the result is the same
  // (tests/suites/build.mjs compares it with o.full on random bases). o.full: everything from scratch, as a save loads.
  // o.hold: nothing that has a neighbour falls (a save loading, should a rule have changed since it was made: it stands,
  // shown red, until something next to it is taken away); what falls drops what it was made of, gathered into piles (spill)
  recompute(o = {}) {
    if (o.full) { this.moved.length = 0; for (const p of this.placed) { p.base = null; p.held = false; p.grounded = this.standsUp(p); p.nb = this.neighbours(p.def, p.pos, p.rot, p); this.dirty.add(p); } }
    for (let wave = 0, fx = 0; wave < 40; wave++) {
      this.reground();
      if (!this.dirty.size) break;
      const set = this.component(this.dirty); this.dirty.clear();
      for (const [p, s] of this.spread(set)) p.support = s;
      let falling = [...set].filter((p) => p.support < MIN_SUPPORT);
      if (o.hold || this.holding) { for (const p of falling) if (p.nb.length || this.holding) { p.held = true; p.support = MIN_SUPPORT; } falling = falling.filter((p) => !p.held); if (!falling.length) break; }
      if (!falling.length) break;
      for (const p of falling) this.breakPiece(p, false, fx++ < 24);   // (the dust and the crash of the first few: a whole house is one great fall)
    }
    this.flushSpill(); this.version++; this.updateTint();
  }
  // whether pieces round where something came or went still rest on another piece, or now stand on the ground of themselves
  // (a floor whose wall was taken from under it, with the land close under it)
  reground() {
    if (!this.moved.length) return; const seen = new Set();
    for (const m of this.moved) for (const q of this.near(m.x, m.z, 10)) {
      if (seen.has(q)) continue; seen.add(q); const b = this.baseOf(q); if (b.solid || !b.fill) continue;
      const gr = !this.restsOn(q.def, q.pos, q.rot, q); if (gr !== q.grounded) { q.grounded = gr; this.dirty.add(q); }
    }
    this.moved.length = 0;
  }
  // every piece joined to these (through neighbours), leaving out skip
  component(seeds, skip) { const out = new Set(), st = [...seeds]; while (st.length) { const p = st.pop(); if (p === skip || p.gone || out.has(p)) continue; out.add(p); for (const q of p.nb || []) if (!out.has(q)) st.push(q); } return out; }
  // Support through a set of joined pieces, from those standing on the ground, the strongest first (Dijkstra's way: each
  // piece gets the best any path from the ground leaves it, as the old sweeps over every piece did until nothing changed),
  // as a map; skip: left out, as if taken down
  spread(set, skip) {
    const s = new Map(), H = [];
    const up = (i) => { while (i > 0) { const j = (i - 1) >> 1; if (H[j][0] >= H[i][0]) break; [H[i], H[j]] = [H[j], H[i]]; i = j; } };
    const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] > H[m][0]) m = l; if (r < H.length && H[r][0] > H[m][0]) m = r; if (m === i) return; [H[i], H[m]] = [H[m], H[i]]; i = m; } };
    const push = (p, v) => { s.set(p, v); H.push([v, p]); up(H.length - 1); };
    for (const p of set) if (p !== skip) { if (p.grounded) push(p, 1); else if (p.held) push(p, MIN_SUPPORT); else s.set(p, 0); }
    while (H.length) {
      const [v, p] = H[0], last = H.pop(); if (H.length) { H[0] = last; down(0); }
      if (v < s.get(p)) continue;
      for (const q of p.nb) { if (q === skip || q.grounded || !s.has(q)) continue; const w = v * carry(q, p); if (w > s.get(q) + 1e-9) push(q, w); }
    }
    return s;
  }
  // what would come down if p were taken away (for the warning before it is: hold to take it down)
  wouldFall(p) {
    if (this.fallFor?.p === p && this.fallFor.v === this.version) return this.fallFor.list;
    const list = []; for (const [q, s] of this.spread(this.component(p.nb, p), p)) if (s < MIN_SUPPORT) list.push(q);
    this.fallFor = { p, v: this.version, list }; return list;
  }
  // ---- What falls drops what it was made of (Valheim's way: nothing built is simply lost), where it fell: in piles by kind,
  // one to every 6 m of ground and a stack each, so a house coming down leaves a few heaps rather than hundreds of bundles;
  // laid down once the collapse is over, on what still stands below or the ground (pickups.landAt)
  spill(id, n, at) {
    if (!n || !ITEMS[id]) return; const k = `${id}|${Math.round(at.x / 6)},${Math.round(at.z / 6)}`;
    const s = this.spilt.get(k) || this.spilt.set(k, { id, n: 0, x: 0, z: 0, y: Infinity }).get(k); s.x += at.x * n; s.z += at.z * n; s.n += n; s.y = Math.min(s.y, at.y);
  }
  flushSpill() {
    if (!this.g.pickups) { this.spilt.clear(); return; }
    for (const s of this.spilt.values()) { const st = ITEMS[s.id].stack, x = s.x / s.n, z = s.z / s.n; for (let n = s.n, i = 0; n > 0; n -= st, i++) this.g.pickups.drop(s.id, Math.min(n, st), x + (i ? Math.cos(i * 2.4) * 0.5 : 0), z + (i ? Math.sin(i * 2.4) * 0.5 : 0), undefined, s.y + 0.5); }
    this.spilt.clear();
  }
  breakPiece(p, recompute = true, fx = true) {
    const c = p.boxes[0] ? p.boxes[0].getCenter(new THREE.Vector3()) : p.pos;
    if (fx) { dust(c, 16, 0xa08060, 0.5); burst(c, { color: 0x8a6440, n: 14, speed: 3.5, size: 0.1 }); this.g.sound?.('break', { at: c }); }
    this.remove(p, false); if (recompute) this.recompute();
  }
  damage(p, n, at) { if (p.gone) return; p.hp -= n; this.g.hud.damageNumber?.(at || p.pos.clone().setY(p.pos.y + 1), n, { thing: true }); burst(p.pos.clone().setY(p.pos.y + 1), { color: 0x8a6440, n: 5, speed: 2.5 }); if (p.hp > 0) this.g.sound?.('pieceHit', { at: p.pos }); if (p.hp <= 0) this.breakPiece(p); }
  updateTint() {
    const on = this.hammer;
    for (const p of this.placed) this.glow(p, on ? supportColor(p.support, p.grounded) : 0, on ? 0.2 : 0);
    this.tint = on;
  }
  // (the rings of the benches within a few metres of their reach, while the hammer is out: each made as it comes into
  // view, on the ground or the floor built over it, and let go again once you're away)
  showReach(on) {
    const P = this.g.player.pos, R = BENCH_R + 6, want = new Set();
    if (on) for (const p of this.near(P.x, P.z, R)) if (p.def.station === 'workbench' && Math.hypot(p.pos.x - P.x, p.pos.z - P.z) < R) want.add(p);
    for (const [p, m] of this.rings) if (!want.has(p)) { this.g.scene.remove(m); m.geometry.dispose(); this.rings.delete(p); }
    for (const p of want) {
      if (this.rings.has(p)) continue;
      const n = Math.round((2 * Math.PI * BENCH_R) / MARK), src = MARK_GEO.attributes, k = src.position.count, pos = new Float32Array(n * k * 3), nor = new Float32Array(n * k * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = p.pos.x + Math.cos(a) * BENCH_R, z = p.pos.z + Math.sin(a) * BENCH_R, gr = groundAt(x, z), y = Math.max(gr, this.floorAt(x, z, Math.max(gr, p.pos.y) + 0.2)) + 0.3;
        for (let j = 0; j < k; j++) { const o = (i * k + j) * 3; pos[o] = x + src.position.getX(j); pos[o + 1] = y + src.position.getY(j); pos[o + 2] = z + src.position.getZ(j); nor[o] = src.normal.getX(j); nor[o + 1] = src.normal.getY(j); nor[o + 2] = src.normal.getZ(j); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, reachMat); m.renderOrder = 5; this.g.scene.add(m); this.rings.set(p, m);
    }
  }
  // The reach a workbench would have, round its ghost while you place it (the user, Dec: "I want to see the 20 m area
  // around the workbench that I can build in" before putting it down): the same ring of markers in the same material (no
  // new program), laid over the ground and any floor where it would stand, following the ghost. Made once; as the ghost
  // moves only the markers' heights are set again, and the mesh is moved under it
  ghostReach(at) {
    let m = this.ghostRing;
    if (!at) { if (m) m.visible = false; return; }
    const n = Math.round((2 * Math.PI * BENCH_R) / MARK_GHOST), src = GHOST_GEO.attributes, k = src.position.count;
    if (!m) {
      const pos = new Float32Array(n * k * 3), nor = new Float32Array(n * k * 3);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; for (let j = 0; j < k; j++) { const o = (i * k + j) * 3; pos[o] = Math.cos(a) * BENCH_R + src.position.getX(j); pos[o + 1] = src.position.getY(j); pos[o + 2] = Math.sin(a) * BENCH_R + src.position.getZ(j); nor[o] = src.normal.getX(j); nor[o + 1] = src.normal.getY(j); nor[o + 2] = src.normal.getZ(j); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      m = this.ghostRing = new THREE.Mesh(geo, reachMat); m.renderOrder = 5; m.frustumCulled = false; m.userData.at = new THREE.Vector3(Infinity, 0, 0); this.g.scene.add(m);
    }
    m.visible = true; if (m.userData.at.distanceToSquared(at) < 0.0025) return; m.userData.at.copy(at);
    const P = m.geometry.attributes.position, A = P.array; m.position.set(at.x, 0, at.z);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = at.x + Math.cos(a) * BENCH_R, z = at.z + Math.sin(a) * BENCH_R, gr = groundAt(x, z), y = Math.max(gr, this.floorAt(x, z, Math.max(gr, at.y) + 0.2)) + 0.45;
      for (let j = 0; j < k; j++) A[(i * k + j) * 3 + 1] = y + src.position.getY(j);
    }
    P.needsUpdate = true;
  }
  // ---- doors, fires, beds, chests, stations
  setDoor(p, open, instant) { p.state.open = open; p.targetA = open ? -Math.PI / 2 * 0.95 : 0; if (instant) this.swing(p, 1); if (open) this.g.colliders.removeGroup(p.uid); else this.addColliders(p); }
  // a door's (or each of a gate's leaves') turn towards where it's going, k of the way: a leaf hinged at its right end turns
  // the other way, so both of a gate's leaves (and the two of a double gate) swing out to the same side
  swing(p, k) { if (p.leaves) p.def.door.leaves.forEach((l, i) => { const r = p.leaves[i].rotation; r.y += (p.targetA * l.s - r.y) * k; }); else { const a = p.def.gate && p.def.door.hinge > 0 ? -p.targetA : p.targetA; p.inner.rotation.y += (a - p.inner.rotation.y) * k; } }
  // the other leaf of a double gate: a gate whose free end meets this one's (Left and Right hung from opposite posts), which
  // opens and shuts with it, Valheim's way
  partner(p) {
    if (!p.def.gate || p.leaves) return null; const end = p.snaps.find((s) => s.distanceTo(p.pos) > 0.5);
    for (const q of this.near(p.pos.x, p.pos.z, 6)) if (q !== p && q.def.gate && !q.leaves && q.snaps.some((s) => Math.hypot(s.x - end.x, s.z - end.z) < 0.05 && Math.abs(s.y - end.y) < 0.6 && s.distanceTo(q.pos) > 0.5)) return q;   // (on a slope the two may stand at different heights)
    return null;
  }
  addFlame(p) {
    const g = new THREE.Group(), big = p.def.fire, [fy, fs] = p.def.flame || [1.62, 1];   // (a brazier's: its own height and size, pieces.js FURN)
    const f1 = fireBundle({ seed: fireSeed(p.pos.x, p.pos.z), w: big ? 1.1 : 0.26, h: big ? 1.3 : 0.4, tongues: big ? 4 : 1 }, lift); f1.position.y = big ? -0.04 : -0.02; g.add(f1); g.position.y = big ? 0.1 : fy; g.scale.setScalar(big ? 1 : fs); p.obj.add(g); p.flame = g; g.visible = !!p.state.lit;   // (in texels, as the lair's: render/pixfx.js)
  }
  // (X: the crosshair, and then only the piece it is on: crosshair.js. By its own shape, a door's as it hangs, or its box)
  interactable(pos, fwd, X) {
    const u = this.usable(pos, fwd, X); if (!u) return null; const o = this.does(u[0]); if (o) o.t = u[1]; return o;
  }
  usable(pos, fwd, X) {
    let best = null, bd = X ? Infinity : 2.6;
    for (const p of this.near(pos.x, pos.z, 4)) {
      const d = p.def; if (!(d.door || d.fire || d.torch || d.bed || d.chest || d.station || d.cook)) continue;
      const c = p.boxes[0] ? p.boxes[0].getCenter(new THREE.Vector3()) : p.pos, dist = Math.hypot(c.x - pos.x, c.z - pos.z) - 0.4;
      if (X) {
        if (dist > 2.8) continue; let t = null; _ray.set(X.origin, X.dir); _ray.far = 20; const h = _ray.intersectObjects(p.inner.children, false)[0]; if (h) t = h.distance;
        if (t === null && !d.door) { for (const b of p.boxes) { const q = X.box(b, 0.06); if (q !== null && (t === null || q < t)) t = q; } if (t === null && !p.boxes.length) { const m = p.mid || p.pos; t = X.post(m.x, p.pos.y, m.z, 0.45, d.cook ? 1.4 : 0.9); } }
        if (t !== null && t < bd) { bd = t; best = p; } continue;
      }
      if ((c.x - pos.x) * fwd.x + (c.z - pos.z) * fwd.z < -0.3) continue;
      if (dist < bd) { bd = dist; best = p; }
    }
    return best && [best, bd];
  }
  // what E does at a piece
  does(best) {
    // a cooking stand over a fire: E goes to the stand only when it has something to do (food to take off, or meat to put
    // on over a burning fire); otherwise to the fire, so you can always light it or feed it, meat in your pack or not
    const stand = best.def.cook ? best : best.def.fire ? [...this.near(best.pos.x, best.pos.z, 2)].find((q) => q.def.cook && q.pos.distanceTo(best.pos) < 1.5) : null;
    const hearth = stand && (best.def.fire ? best : [...this.near(stand.pos.x, stand.pos.z, 2)].find((q) => q.def.fire && q.pos.distanceTo(stand.pos) < 1.5));
    if (stand && hearth) {
      const st = stand.state.cook, ready = st.some((c) => c.t >= c.need), raw = this.g.inv.count('rawMeat') + this.g.inv.count('rawFish');
      best = ready || (hearth.state.lit && raw && st.length < stand.def.cook) ? stand : hearth;
    }
    const p = best, d = p.def, inv = this.g.inv;
    if (d.door) { const two = this.partner(p); return { label: p.state.open ? 'Close' : 'Open', sub: two ? 'Double gate' : d.name, use: () => { const open = !p.state.open; this.setDoor(p, open); if (two && two.state.open !== open) this.setDoor(two, open); this.g.sound?.('door', { open, at: p.pos }); } }; }
    const full = d.hearth ? 20 : 10;   // (a stone hearth holds twice the wood)
    if (d.fire) return { label: p.state.lit ? `Add wood (${Math.ceil(p.state.fuel)}/${full})` : inv.count('wood') ? 'Light the fire' : 'Needs wood to light', sub: d.name, alt: this.douseAction(p), use: () => {
      if (!inv.count('wood')) { this.g.hud.toast('You have no wood'); return; } if (p.state.fuel >= full && p.state.lit) { this.g.hud.toast('The fire is full'); return; }
      if (!p.state.lit) this.g.sound?.('fireStart', { at: p.pos }); inv.take('wood', 1); p.state.fuel = Math.min(full, (p.state.lit || p.state.doused ? p.state.fuel : 0) + 1);   /* a fire you put out keeps its wood */ p.state.lit = true; p.state.doused = false; p.state.rainT = 0; p.flame.visible = true; burst(p.pos.clone().setY(p.pos.y + 0.4), { color: 0xffa040, n: 10, speed: 1.5, grav: -2 }); } };
    if (d.torch) return { label: p.state.lit ? 'Burning' : inv.count('resin') ? 'Light it (resin)' : 'Needs resin', sub: d.name, use: () => { if (!p.state.lit && inv.take('resin', 1)) { p.state.lit = true; p.state.fuel = 4; p.flame.visible = true; this.g.sound?.('fireStart', { at: p.pos }); } } };
    if (d.bed) return { label: 'Sleep', sub: 'Bed', use: () => this.sleep(p) };
    if (d.chest) { const who = this.g.net?.on && this.g.net.chestOf(p); return { label: who ? 'In use' : 'Open', sub: who ? `${who.name} is looking in it` : 'Chest', use: () => { if (!who) this.openChest(p); } }; }
    if (d.station) return { label: 'Craft', sub: d.name, use: () => { this.g.hud.toggle(true); this.g.crafting.open('craft'); } };
    if (d.cook) {
      // every piece cooks on its own timer; one press puts on all the raw meat that fits, or takes off all that's done
      const ready = p.state.cook.filter((c) => c.t >= c.need), free = d.cook - p.state.cook.length, raw = inv.count('rawMeat') + inv.count('rawFish');
      const fire = [...this.near(p.pos.x, p.pos.z, 2)].find((q) => q.def.fire && q.state.lit && q.pos.distanceTo(p.pos) < 1.5), alt = fire ? this.douseAction(fire) : null;
      if (ready.length) return { alt, label: `Take ${ready.length > 1 ? `${ready.length} off the stand` : ITEMS[this.cookedAs(ready[0])].name.toLowerCase()}`, sub: ready.some((c) => this.burnt(c)) ? 'Cooking Stand · left on too long, it burnt' : 'Cooking Stand', use: () => {
        for (const c of ready) { p.state.cook.splice(p.state.cook.indexOf(c), 1); this.g.give(this.cookedAs(c), 1); } this.drawCook(p); } };
      if (raw && free > 0) return { alt, label: `Cook ${Math.min(raw, free) > 1 ? `${Math.min(raw, free)} pieces of meat` : (inv.count('rawMeat') ? 'raw meat' : 'raw fish')}`, sub: `Cooking Stand · ${p.state.cook.length}/${d.cook}`, use: () => {
        for (const id of ['rawMeat', 'rawFish']) while (p.state.cook.length < d.cook && inv.take(id, 1)) p.state.cook.push({ id, t: 0, need: ITEMS[id].cook.time });
        this.drawCook(p); } };
      const left = Math.min(...p.state.cook.map((c) => c.need - c.t));
      return { alt, label: p.state.cook.length ? `Cooking… ${Math.max(1, Math.ceil(left))} s` : 'Needs raw meat', sub: p.state.cook.length ? `Cooking Stand · ${p.state.cook.length}/${d.cook}${fire ? '' : ' · the fire is out'}` : 'Cooking Stand', use: () => {} };
    }
    return null;
  }
  // F at a lit campfire puts it out (its remaining wood stays for when you light it again)
  douseAction(p) {
    if (!p.state.lit) return null;
    return { key: 'F', label: 'Put out fire', use: () => { p.state.lit = false; p.state.doused = true; p.state.rainT = 0; p.flame.visible = false; dust(p.pos.clone().setY(p.pos.y + 0.5), 14, 0x8a8a8a, 0.45); this.g.sound?.('douse', { at: p.pos }); } };
  }
  // ---- Cooking. Each piece on a stand cooks on its own timer over a lit fire; left on as long again once it's done, it burns
  // to coal (Valheim's way: take it off in time). Each piece turns from raw red to brown as it cooks, and black as it
  // burns, with a ring over it filling as it goes (BURN: how many times its cooking time it may hang there)
  burnt(c) { return c.t >= c.need * BURN; }
  cookedAs(c) { return this.burnt(c) ? 'coal' : c.t >= c.need ? ITEMS[c.id].cook.to : c.id; }
  drawCook(p) {
    if (!p.meat) { p.meat = new THREE.Group(); p.obj.add(p.meat); }
    p.meat.clear(); const mats = (p.meatMats ||= []);   // (each stand keeps its pieces' materials: made once, coloured as they cook)
    p.state.cook.forEach((c, i) => {
      const m = new THREE.Mesh(MEAT_GEO, (mats[i] ||= new THREE.MeshStandardMaterial({ roughness: 0.7 }))); m.position.set(-0.4 + i * 0.4, 0.92, 0); p.meat.add(m);
      const ring = new THREE.Group(), back = new THREE.Mesh(RING[RING.length - 1], ringBack), arc = new THREE.Mesh(RING[0], ringMat); arc.renderOrder = back.renderOrder = 6; ring.add(back, arc); ring.position.set(-0.4 + i * 0.4, 1.22, 0); ring.visible = false; p.meat.add(ring); m.userData.ring = ring;
    });
    this.tintCook(p, !!this.g.player && p.pos.distanceTo(this.g.player.pos) < 5);
  }
  // each piece's colour and ring by how far along it is (rings only for a stand you stand by: drawn every frame while it cooks)
  tintCook(p, show) {
    if (!p.meat) return; const meats = p.meat.children.filter((m) => m.userData.ring);
    p.state.cook.forEach((c, i) => {
      const m = meats[i]; if (!m) return; const k = Math.min(1, c.t / c.need), b = clamp((c.t - c.need) / (c.need * (BURN - 1)), 0, 1);
      m.material.color.setHex(0xb8443a).lerp(_cookC.setHex(0x7a4a24), k).lerp(_cookC.setHex(0x1e1712), b * b);
      const ring = m.userData.ring; ring.visible = show; if (!show) return; ring.quaternion.copy(camera.quaternion).premultiply(_cookQ.copy(p.obj.quaternion).invert());
      const f = k < 1 ? k : b, arc = ring.children[1]; arc.geometry = RING[Math.min(RING.length - 1, Math.floor(f * (RING.length - 1)))]; arc.material = k < 1 ? ringMat : ringHot;   // (amber while it cooks, red as it chars)
    });
  }
  // The bed: E sets where you wake after a fall (beside it, on its clear side: acts.js wakeSpot; bx, bz the bed itself, so
  // the waking can find it again), and under a roof once evening comes you sleep the night through (acts.js sleep: the
  // clock is run on to the morning there, and rest() given at dawn)
  sleep(p) {
    const g = this.g, S = g.S, at = g.acts?.wakeSpot(p, g.player.pos) ?? { x: p.pos.x + Math.sin(p.rot) * 1.4, z: p.pos.z + Math.cos(p.rot) * 1.4 }; S.bed = { x: at.x, z: at.z, bx: p.pos.x, bz: p.pos.z };
    if (!this.sheltered(p.pos.clone().setY(p.pos.y + 0.3))) { g.hud.toast('Your spawn point is set. You need a roof over the bed to sleep.'); return; }
    if (S.time < 0.68) { g.hud.toast('Your spawn point is set. You can only sleep once evening comes.'); return; }
    // (Valheim's: not with enemies about, a beast's fight on or anything hostile that knows you're there within ENEMY_R,
    // nor wet through)
    if (g.trial?.fighting || (g.creatures?.list || []).some((c) => !c.dead && !c.gone && !c.T.passive && c.aware && c.pos.distanceTo(p.pos) < ENEMY_R)) { g.hud.toast('Your spawn point is set. You can\'t sleep now: enemies are near.'); return; }
    if (g.player.stats?.has?.('wet')) { g.hud.toast('Your spawn point is set. You are too wet to sleep: dry off by a fire first.'); return; }
    const rest = () => { g.player.stats.add('rested', this.home.restedAt(p.pos)); g.player.stats.heal(99); g.hud.toast(`You wake <b>rested</b> (comfort ${g.player.stats.comfort}). Day ${S.day}.`); };   // (as long as the comfort round the bed allows: home.js)
    if (g.acts) g.acts.sleep(p, rest); else g.hud.sleep?.(() => { S.time = 0.03; S.day++; rest(); });   // (lying down on it, the night, getting up again: game/acts.js)
  }
  // ---- chest window: click an item to move it between the chest and your pack
  buildChestPanel() {
    const p = document.createElement('div'); p.className = 'pnl hidden'; p.id = 'chestPanel';
    p.innerHTML = '<h2>Chest</h2><div class="pbody"><div class="grid" id="chestGrid"></div><div class="chestFoot"><button class="btn small" id="chestSort">Sort Items</button><button class="btn small" id="chestTake" title="Everything in the chest into your pack">Take All</button><button class="btn small" id="chestStore" title="Whatever the chest already holds some of, from your pack into it">Store Stacks</button><p class="hint">Click to move between the chest and your pack</p></div></div>';
    document.getElementById('invPanel').prepend(p); this.chestEl = p;
    p.addEventListener('click', (e) => {
      if (!this.chest) return; const C = this.chest.inv, I = this.g.inv;
      if (e.target.closest('#chestSort')) { C.sort(); this.drawChest(); return; }
      if (e.target.closest('#chestTake')) { C.slots.forEach((_, i) => this.takeOut(i)); I.onChange?.(); this.drawChest(); return; }
      // (Valheim's "place stacks": what the chest keeps some of goes to it from the pack, never what you wear or the hotbar)
      if (e.target.closest('#chestStore')) { const ids = new Set(C.slots.filter(Boolean).map((s) => s.id)); for (let i = COLS; i < I.slots.length; i++) { const it = I.slots[i]; if (!it || it.worn || !ids.has(it.id)) continue; const left = C.add(it.id, it.n, it.dur !== undefined ? { dur: it.dur } : {}); if (left) it.n = left; else I.slots[i] = null; } I.onChange?.(); this.drawChest(); return; }
      const s = e.target.closest('.slot'); if (!s) return; this.takeOut(+s.dataset.i); this.drawChest();
    });
    this.g.hud.onSlotClick = (i) => { if (!this.chest) return false; const it = this.g.inv.slots[i]; if (!it || it.worn) return true; const left = this.chest.inv.add(it.id, it.n, it.dur !== undefined ? { dur: it.dur } : {}); if (left) it.n = left; else this.g.inv.slots[i] = null; this.g.inv.onChange?.(); this.drawChest(); return true; };
  }
  takeOut(i) { const C = this.chest.inv, it = C.slots[i]; if (!it) return; const left = this.g.inv.add(it.id, it.n, it.dur !== undefined ? { dur: it.dur } : {}); if (left) it.n = left; else C.slots[i] = null; }
  openChest(p) { this.chest = p; this.chestEl.classList.remove('hidden'); document.getElementById('craftPanel').classList.add('hidden'); this.g.hud.toggle(true); this.drawChest(); this.g.sound?.('chest'); }
  closeChest() { if (this.chest) this.g.sound?.('chest', false); this.chest = null; this.chestEl.classList.add('hidden'); document.getElementById('craftPanel').classList.remove('hidden'); }
  drawChest() { if (!this.chest) return; const [c] = this.chest.def.chest; const el = document.getElementById('chestGrid'); el.style.gridTemplateColumns = `repeat(${c}, var(--slot))`; el.innerHTML = this.chest.inv.slots.map((s, i) => (s ? `<div class="slot" data-i="${i}" title="${ITEMS[s.id].name}">${icon(ITEMS[s.id].icon)}${s.n > 1 ? `<em>${s.n}</em>` : ''}${ITEMS[s.id].dur ? `<div class="dur"><i style="width:${(s.dur / ITEMS[s.id].dur) * 100}%;${s.dur / ITEMS[s.id].dur < 0.25 ? 'background:#d65446' : ''}"></i></div>` : ''}</div>` : `<div class="slot empty" data-i="${i}"></div>`)).join(''); }
  // Taking a piece down (MMB or X): at once if nothing rests on it. One that holds others up (review: one stray click took a
  // whole storey down) first flashes red all that would fall with it, and comes down at a second press within a few
  // seconds, or with X held; a chest with things in it stays until it's emptied
  takeDown(tp, dt) {
    const g = this.g, now = performance.now(), press = !!tp && (input.clicks.includes(1) || hit('KeyX'));
    // (the warning lasts a few seconds, and a moment's aim off the piece doesn't end it)
    if (this.arm && (this.arm.p.gone || now - this.arm.t > 3500 || (this.arm.p !== tp ? (this.arm.off += dt) > 0.4 : (this.arm.off = 0)))) { this.arm = null; this.updateTint(); }
    const armed = !!tp && this.arm?.p === tp;
    if (armed) { this.flash(this.arm.fall, now); if (input.keys.KeyX && (this.arm.held += dt) > 0.6) { this.arm = null; this.takeOff(tp); return; } }
    if (!press) return;
    if (armed) { this.arm = null; this.takeOff(tp); return; }
    if (!this.inReach(tp.def, tp.pos)) { g.hud.toast(NO_BENCH); return; }
    if (tp.inv?.slots.some(Boolean)) { g.hud.toast('Empty the chest before you take it down'); return; }
    const fall = this.wouldFall(tp);
    if (!fall.length) { this.takeOff(tp); return; }
    if (this.arm) this.updateTint();
    this.arm = { p: tp, fall, t: now, held: 0, off: 0 }; g.hud.toast(`It holds up ${fall.length} piece${fall.length > 1 ? 's' : ''}: press again, or hold <span class="kbd">X</span>, to take it down`);
  }
  takeOff(p) { this.remove(p, true); this.recompute(); this.g.sound?.('break', { at: p.pos }); }
  flash(list, now) { const k = 0.5 + 0.5 * Math.sin(now * 0.012); for (const p of list) this.glow(p, 0xff2010, 0.25 + 0.5 * k); }
  // ---- per frame
  update(dt) {
    const g = this.g, hammer = this.hammer; this.dt = dt;
    if (hammer !== this.tint) { if (!hammer) this.stop(); this.updateTint(); }   // (put away, the piece goes with it)
    this.showReach(hammer && !g.S.freeBuild);   // (Free build asks for no bench: no rings)
    if (!hammer && this.ghost) { this.ghost.visible = false; this.preview(null); }
    if (hammer && !input.uiOpen && !g.player.dead) {
      if (input.clicks.includes(2)) { g.buildMenu.toggle(true); input.clicks.length = 0; return; }
      if (this.sel) {
        // Q: free placement, or snapping again (acts.js lets Q kick only while no piece is up)
        if (this.placing && hit('KeyQ')) this.setFree(!this.free);
        if (this.free && this.placing) {
          this.rot += (input.wheelPx / 100) * FREE_STEP; input.wheel = input.wheelPx = 0;
          if (input.keys.KeyR) { if (!this.rHeld) { this.rHeld = true; this.rDrag = 0; } this.rot -= input.dx * FREE_TURN; this.rDrag += Math.abs(input.dx) + Math.abs(input.dy); input.dx = input.dy = 0; }   // (the mouse turns the piece, not the camera)
          else if (this.rHeld) { this.rHeld = false; if (this.rDrag < 6) this.rot += Math.PI / 8; }   // (a tap, the mouse still)
        } else {
          this.rHeld = false; const step = this.aligned ? Math.PI / 2 : Math.PI / 8;   // quarter turns against a structure, finer on open ground
          if (hit('KeyR')) this.rot += step;
          if (input.wheel) { this.rot += input.wheel * step; input.wheel = input.wheelPx = 0; }
        }
        if (hit('Escape') || hit('Tab') || hit('KeyC')) { this.stop(); consume('Escape', 'Tab', 'KeyC'); return; }   // (used up: the first press puts the piece down, the next opens the pack)
      }
      const target = this.aim(), tp = target?.piece && target.p.distanceTo(g.player.pos) <= REACH ? target.piece : null;   // (taken down and mended within the hero's reach, as placed)
      this.takeDown(tp, dt);   // (MMB or X)
      if (this.sel === 'repair') {
        g.hud.prompt(tp ? 'LMB' : null, tp ? `Repair ${tp.def.name}` : '', tp ? health(tp) : '');
        if (tp && input.clicks.includes(0)) { if (!this.inReach(tp.def, tp.pos)) g.hud.toast(NO_BENCH); else if (tp.hp < tp.def.hp) { tp.hp = tp.def.hp; burst(target.p, { color: 0xffe0a0, n: 8, speed: 1.5, grav: -1 }); g.sound?.('repair'); } else g.hud.toast('Not damaged'); }
      } else if (this.sel && this.ghost) {
        const r = this.placeGhost();
        const pd = r?.def || this.ghostDef;   // (a roof top at its width, or offered for a panel: placeGhost)
        if (r) { const s = this.lastSup; g.hud.prompt('LMB', r.why || `Place ${pd.name}${r.offered ? ': it closes the gap' : ''}`, r.why ? '' : Object.entries(pd.mats).map(([m, n]) => `${n} ${ITEMS[m].name.toLowerCase()}`).join(', ') + (s && !s.grounded ? ` · held up ${Math.round(s.s * 100)}%` : '')); } else g.hud.prompt(null);
        if (r && !r.why && input.clicks.includes(0)) {
          if (!g.S.freeBuild) g.inv.takeMats(pd.mats);
          const p = this.place(pd.id, r.pos, r.rot); dust(p.pos.clone().setY(p.pos.y + 0.2), 8, 0xb8a684, 0.3); addShake(0.08); g.sound?.('build', { at: p.pos }); if (p.def.fire) g.sound?.('fireStart', { at: p.pos }); g.acts?.hammer(p.pos);   // (a campfire is lit as it's laid)
          if (!g.inv.has(pd.mats) && !g.S.freeBuild) g.hud.toast(`Out of materials for ${pd.name.toLowerCase()}`);
        }
      } else if (tp) { const n = this.wouldFall(tp).length; g.hud.prompt('MMB', this.arm?.p === tp ? `Again to take it down: ${n} more will fall` : `Remove ${tp.def.name}`, `${health(tp)}${n ? ` · holds up ${n}` : ''}`); }
    }
    const placing = this.placing && !g.player.dead; if (!placing) this.freeShown = false;
    this.ghostReach(placing && this.ghost.visible && this.ghostDef.station === 'workbench' && !g.S.freeBuild ? this.ghost.position : null);
    g.hud.buildMode?.(placing && this.free && !input.uiOpen);
    // doors swing, fires burn (and go out in the rain if nothing covers them), food cooks
    const lights = [], heated = new Set();   // cooking stands over a lit fire this frame (each cooks once, however many fires)
    for (const p of this.placed) {
      if (p.def.door && p.targetA !== undefined) this.swing(p, Math.min(1, dt * (p.def.gate ? 5 : 8)));   // (a gate swings a little slower than a door)
      if ((p.def.fire || p.def.torch) && p.state.lit) {
        // (a fire standing in water, as an old save may have one, goes out: the water's level doesn't change, so asked once)
        if (p.def.fire && (p.inWater ??= waterAt(p.pos.x, p.pos.z) > p.pos.y + WET)) { p.state.lit = false; p.flame.visible = false; dust(p.pos.clone().setY(p.pos.y + 0.5), 10, 0x777777, 0.4); g.nearMsg?.(p.pos, 'The water put the fire out'); g.sound?.('douse', { at: p.pos }); continue; }
        p.state.fuel -= dt / (p.def.hearth ? 360 : p.def.fire ? 240 : 600);   // (a hearth's banked fire burns each log a half longer, and the rain doesn't reach it)
        const wet = !p.def.hearth && g.weatherRain?.() > 0.3 && !this.roofed(p);
        p.state.rainT = wet ? (p.state.rainT || 0) + dt : 0;
        if (p.state.fuel <= 0 || p.state.rainT > 8 + (p.uid.length % 5)) { p.state.lit = false; p.flame.visible = false; dust(p.pos.clone().setY(p.pos.y + 0.5), 10, 0x777777, 0.4); if (p.state.rainT > 8) { g.nearMsg?.(p.pos, 'The rain put the fire out'); g.sound?.('douse', { at: p.pos }); } }
        // (its flame and its light burning as one, render/flame.js, gently: a camp's fire, not a brazier in a draught)
        p.lightPos ||= p.pos.clone().setY(p.pos.y + (p.def.fire ? 1 : (p.def.flame?.[0] ?? 1.62) + 0.2)); const b = burnLight(p.lightPos, p.seed ??= fireSeed(p.pos.x, p.pos.z), p.def.fire ? 0.08 : 0.03, 0.75);
        if (p.flame) { const fs = p.def.flame?.[1] ?? 1; burnShape(p.flame, b); p.flame.scale.multiply(_fs.set(fs, fs * (0.6 + Math.min(1, p.state.fuel / 3) * 0.4), fs)); p.flame.rotation.y = performance.now() * 0.0007; }
        if (p.def.fire && Math.random() < dt * 3) dust(p.pos.clone().setY(p.pos.y + 0.9), 1, 0x8a8a8a, 0.25);
        lights.push(p);
        // standing in the fire burns
        if (p.def.fire && g.player.pos.distanceTo(p.pos) < 0.7) g.player.stats.damage(3 * dt);
        // cooking over it
        for (const q of this.near(p.pos.x, p.pos.z, 1.5)) if (q.def.cook && q.state.cook.length) heated.add(q);
      }
    }
    // (a piece done lets go a puff of steam, and the stand sizzles once however many came done together, sound.js cooked:
    // you hear it's ready from across the camp)
    // (and one left on as long again burns: dark smoke, and word of it if you're near)
    for (const q of heated) { let ch = false; q.state.cook.forEach((c, i) => { const was = c.t >= c.need, char = this.burnt(c); c.t += dt; const at = () => q.obj.localToWorld(new THREE.Vector3(-0.4 + i * 0.4, 1.02, 0)); if (!was && c.t >= c.need) { ch = true; dust(at(), 7, 0xe8e4dc, 0.22); } if (!char && this.burnt(c)) { dust(at(), 10, 0x2a2622, 0.3); g.nearMsg?.(q.pos, 'The meat on the stand has burnt'); } else if (c.t > c.need * 1.5 && !char && Math.random() < dt * 4) dust(at(), 1, 0x4a443e, 0.2); }); if (ch) g.sound?.('cooked', { at: q.obj.localToWorld(new THREE.Vector3(0, 0.95, 0)) }); }
    // the rings over the meat on a stand you stand by; the colours of all that cook
    const ringed = new Set(); for (const q of this.near(g.player.pos.x, g.player.pos.z, 5)) if (q.def.cook && q.state.cook.length && q.pos.distanceTo(g.player.pos) < 5) ringed.add(q);
    for (const q of new Set([...heated, ...ringed, ...(this.ringed || [])])) this.tintCook(q, ringed.has(q)); this.ringed = ringed;
    // light from the shared pool (the nearest fires get it, the nearest of all casting shadows: render/lights.js); a fire
    // bright close by and falling off fast (decay 2), so the camp round it is lit warm and the night beyond stays night
    for (const p of lights) { const b = p.lightPos.burn; askLight(p.lightPos, (p.def.fire ? 82 : 9.2) * b.k * Math.min(1, 0.4 + p.state.fuel / 3), p.def.fire ? 18 : 12, b.col, p.def.fire ? 2 : 1.6, true, undefined, b.at); }
    if (this.chest && !input.uiOpen) this.closeChest();
    this.home.update(dt);
  }
  // ---- what the others of a room build and take down (net/island.js): put in and taken away as they did it, nothing dropped or
  // given for it here, and nothing let fall that they haven't said fell (holding)
  rowOf(p) { const { smoke: _s, rainT: _r, ...state } = p.state; if (p.inv) state.slots = p.inv.slots; return { id: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z, rot: p.rot, hp: Math.round(p.hp * 10) / 10, state }; }
  leave(p) { this.holding = true; try { dust(p.pos.clone().setY(p.pos.y + 0.6), 8, 0xa08060, 0.4); this.remove(p, false); } finally { this.holding = false; } }
  settle() { this.holding = true; try { this.recompute(); } finally { this.holding = false; } }
  join(list) {
    this.holding = true; try {
      if (list.length > 12) { this.load(list); return; }
      for (const o of list) { const p = this.place(o.id, new THREE.Vector3(o.x, o.y, o.z), o.rot, { uid: o.uid, hp: o.hp, state: o.state }); if (p) { dust(p.pos.clone().setY(p.pos.y + 0.2), 6, 0xb8a684, 0.3); this.g.sound?.('build', { at: p.pos }); } }
    } finally { this.holding = false; }
  }
  toJSON() { return this.placed.map((p) => ({ uid: p.uid, id: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z, rot: p.rot, hp: p.hp, state: { ...p.state, slots: p.inv?.slots } })); }
  // A save loading: every piece in first, then the ground shaped to them all and their support worked out once (placed one
  // by one, a piece saved before what now holds it up fell for good as it loaded, and each one redid the whole base: 4.7 s
  // for 400 pieces). Pieces of a kind no longer built are left out, and the ids go on from the highest in use, so a new
  // piece never takes the id (its colliders, its ground) of one that stands
  load(list) {
    const num = (u) => +String(u).replace(/^pc/, '') || 0, used = new Set(this.placed.map((p) => p.uid)), mine = [];
    this.seq = 1 + Math.max(this.seq - 1, ...list.map((o) => num(o.uid)), ...this.placed.map((p) => num(p.uid)));
    for (const o of list) { const uid = o.uid && !used.has(o.uid) ? o.uid : 'pc' + this.seq++; used.add(uid); const p = this.place(o.id, new THREE.Vector3(o.x, o.y, o.z), o.rot, { uid, hp: o.hp, state: o.state, defer: true }); if (p) mine.push(p); }
    for (const p of mine) this.shape(p);
    this.recompute({ full: true, hold: true });
  }
}
