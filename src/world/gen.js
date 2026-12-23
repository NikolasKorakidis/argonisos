// World generation for Argonisos: pure, deterministic functions with no three.js dependency, shared by the main thread
// (gameplay: ground height, biome under your feet) and the terrain worker (meshes, colours, vegetation placement).
//
// Layout of the continent (+x east, +z south), radius WORLD.R:
//   Pedias  — the fertile heart: rolling meadows, olive groves, golden fields, 2–30 m. Where every chosen one wakes up.
//   Yleos   — a ring of dark forested hills around it, 30–100 m, misty valleys and ridges.
//   Valtos  — a swamp sector in the south-west running down to the sea, mostly at water level. Sealed by Zeus.
//   Olympos — one great massif rising out of the far hills, rock above the trees and snow on its head, one path up (see PEAK).
//   The sea all around, with beaches and bays.
// Biome borders are domain-warped so they wander like real ones; heights blend across them so there are no seams.
import { lerp, smooth } from '../util/math.js';
import { massif, LIE } from './olympos.js';
import { WAYS } from './olympos-land.js';

export const WORLD = { R: 1450, SIZE: 4096, SEA: 0 };
export const BIOME = { PEDIAS: 0, YLEOS: 1, VALTOS: 2 };
export const BIOME_NAMES = ['Pedias', 'Yleos', 'Valtos'];
const VALTOS_ANG = 2.35;                 // direction of the swamp sector (south-west)

let SEED = 1337;
export function setSeed(s) { SEED = s | 0; }


// ---- Noise: gradient (Perlin) noise from an integer hash, quintic fade; fBm and ridged variants. Gradient noise has no
// grid-aligned blockiness, so ridges and borders wander naturally. Output is 0..1.
function ihash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(SEED, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return h ^ (h >>> 16);
}
export function hash2(ix, iz) { return (ihash(ix, iz) >>> 0) / 4294967296; }
const GX = new Float32Array(16), GZ = new Float32Array(16);
for (let i = 0; i < 16; i++) { GX[i] = Math.cos(i / 16 * Math.PI * 2); GZ[i] = Math.sin(i / 16 * Math.PI * 2); }
const grad = (i, j, dx, dz) => { const k = ihash(i, j) & 15; return GX[k] * dx + GZ[k] * dz; };   // (outside noise: a closure made each call was garbage)
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
  const a = grad(xi, zi, xf, zf), b = grad(xi + 1, zi, xf - 1, zf), c = grad(xi, zi + 1, xf, zf - 1), d = grad(xi + 1, zi + 1, xf - 1, zf - 1);
  return 0.5 + (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 0.72;
}
export function fbm(x, z, oct = 4) { let a = 0.5, f = 1, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, z * f - i * 9.1); n += a; f *= 2.03; a *= 0.5; } return s / n; }
export function ridged(x, z, oct = 4) { let a = 0.5, f = 1, s = 0, n = 0; for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise(x * f + i * 31.7, z * f + i * 5.3) * 2 - 1); s += a * r * r; n += a; f *= 2.07; a *= 0.5; } return s / n; }

// ---- Biomes: weights (sum to 1) from warped polar position. Without an `out` it returns a new object, so a caller
// may keep it; the hot paths below pass scratch objects of their own (one each, so a nested call never overwrites the
// weights its caller is still reading).
const _hw = { p: 1, y: 0, v: 0, r: 0 }, _mw = { p: 1, y: 0, v: 0, r: 0 }, _gw = { p: 1, y: 0, v: 0, r: 0 }, _aw = { p: 1, y: 0, v: 0, r: 0 };
export function biomeWeights(x, z, out = { p: 1, y: 0, v: 0, r: 0 }) {
  // two layers of domain warp: broad lobes and bays, then wiggles along the border
  let wx = x + (fbm(x * 0.0009 + 11, z * 0.0009, 3) - 0.5) * 1100, wz = z + (fbm(x * 0.0009, z * 0.0009 - 7, 3) - 0.5) * 1100;
  wx += (fbm(wx * 0.004 + 2, wz * 0.004, 2) - 0.5) * 160; wz += (fbm(wx * 0.004, wz * 0.004 + 9, 2) - 0.5) * 160;
  const r = Math.hypot(wx, wz) / WORLD.R, a = Math.atan2(wz, wx);
  let da = Math.abs(a - VALTOS_ANG); if (da > Math.PI) da = Math.PI * 2 - da;
  const v = smooth(0.9, 0.66, da) * smooth(0.5, 0.6, r);
  const p = (1 - v) * smooth(0.6, 0.5, r);
  out.p = p; out.v = v; out.y = Math.max(0, 1 - p - v); out.r = r;
  return out;
}
export function biomeAt(x, z) { const w = biomeWeights(x, z, _aw); return w.v > 0.5 ? BIOME.VALTOS : w.p >= w.y ? BIOME.PEDIAS : BIOME.YLEOS; }

// How far inland a point is: 1 well inland, 0 at the waterline, negative out at sea (bays and headlands from noise)
export function landness(x, z) {
  const r = Math.hypot(x, z) / WORLD.R, n = (fbm(x * 0.0012 + 3, z * 0.0012 - 5, 4) - 0.5) * 0.42 + (fbm(x * 0.006, z * 0.006, 2) - 0.5) * 0.08;
  return (1 + n - r) / 0.12;
}

// ---- The peak: Olympos, one great massif in the far hills of Yleos: four summits along a crest, cliffs and benches down its
// sides, snow in its gullies. Its shape is carved beforehand (olympos.js); sites.js finds its place once the trial's sites are laid
// out (so none of them moves) and only then switches it on. Out to IN metres from the summit the ground is the mountain's, and over
// the last few to its foot it hands over to the hills (its carved rim is those hills already, so nothing shows).
// a: the way the path comes up onto the top; base: the hills' height where it stands; snow: where the snow begins to lie; towers:
// Stefani's teeth, the Throne of Zeus, which no path climbs
export const PEAK = { on: false, x: 0, z: 0, r: 540, h: 562, snow: 372, a: 0, base: 0, route: [], turns: [], crest: 0, steps: [], ways: [], towers: [] };
const PEAK_IN = 525, PEAK_OUT = 535;
export function setPeak(x, z) {
  PEAK.x = x; PEAK.z = z; PEAK.base = rawHeight(x, z); PEAK.on = true; layWays(); PEAK.a = Math.atan2(PEAK.route.at(-1).z - z, PEAK.route.at(-1).x - x);
  PEAK.towers = [[62, -16], [46, -11], [84, -14]].map(([s, t]) => { let b = null; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const X = x + s * 0.711 - t * 0.704 + i, Z = z + s * 0.704 + t * 0.711 + j, h = rawHeight(X, Z); if (!b || h > b.h) b = { x: X, z: Z, r: 8, h }; } return b; });
}
// The mountain's ground at (x, z), d metres from the summit: the carved land, its steep faces broken up finer than the carving's 3 m
// (knobs and cracks a few metres across; the summit's floor and the skirts left as they are), and the ways cut into it
function peakGround(x, z, d) {
  let h = massif(x - PEAK.x, z - PEAK.z); const k = smooth(0.5, 1.3, LIE.g) * smooth(20, 27, d) * smooth(505, 450, d);
  if (k > 0) { const a = noise(x * 0.23 + 3.1, z * 0.23 - 7.7) * 2 - 1, b = noise(x * 0.11 - 9.4, z * 0.11 + 2.6) * 2 - 1; h += k * (1.1 - 2.6 * Math.abs(a) + 2.4 * b); }
  if (ROUTE.on) { const r = routeAt(x, z); if (r.k > 0) h = lerp(h, r.y, r.k); }
  return h;
}
// Climbing Olympos. On the mountain itself (climbable()) ground steeper than CLIMB.up (about 42°) can't be walked up and steeper
// than CLIMB.slip (about 46°) slides you back down (player.js); everywhere else on the island slopes only slow you. So the faces of
// the upper mountain are closed, and the ways up are the paths laid into it.
// On a path itself the limit is CLIMB.path (and a little more before you slide): its ground is only that steep on the inside of its
// tightest bends, and its rock steps are steeper still, to be jumped (climbLimit: the one to use where).
export const CLIMB = { up: 0.9, slip: 1.05, path: 1.35 };
export const climbLimit = (x, z, slip = false) => routeAt(x, z).k > 0.5 ? CLIMB.path + (slip ? 0.2 : 0) : slip ? CLIMB.slip : CLIMB.up;
export const climbable = (x, z) => { if (!PEAK.on) return false; const d = Math.hypot(x - PEAK.x, z - PEAK.z); return d < 430 && massif(x - PEAK.x, z - PEAK.z) > 118; };
// The ways up (WAYS in olympos-land.js, laid out by hand in tools/olympos.mjs and the mountain drawn to them): the first from the foot
// of the south shoulder in zigzags to the saddle under Skolio, along the ledges under the Throne's wall and round by the north face to
// the top of Mytikas; a second from the saddle up Skolio; a third from the end of the ledges over the Muses' plateau to Profitis Ilias.
// Each is cut into the slope, a bench a few metres wide with a wall on one side and a drop on the other, its bed a little worn in the
// middle and leaning out to shed the rain (routeAt). PEAK.ways keeps them: { name, pts: [{ x, z, y, s }] every 2 m (the cairns and the
// tests follow them), turns: where each leg turns back, crest: where its narrow last stretch begins (indices into pts), steps: its
// rock steps { x, z, y, a }: the foot of each, and the way it faces }. PEAK.route, turns, crest and steps are the first one's.
// (The player, 21 Nov: the way up wasn't smooth. Its grade changes gently, some 40% up the shoulder, level along the ledges and
// 40% again up the north face; its rock steps are a metre high, each one a single jump.)
const ROUTE = { on: false, pts: [], grid: new Map(), box: [0, 0, 0, 0], dn: null, last: null };
const RG = 16, PATH = { w: 2.6, b: 3.5, cw: 1.9, cb: 2.6, rise: 1.0, gap: 5, camber: 0.035, dish: 0.06 };
function layWays() {
  const P = PEAK, all = ROUTE.pts = [], narrow = [], sharp = []; ROUTE.on = false; ROUTE.grid.clear(); P.ways = [];
  WAYS.forEach((W, w) => {
    const pts = [], steps = [], q = W.p, n = q.length / 3, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(q[i * 3] - q[i * 3 - 3], q[i * 3 + 1] - q[i * 3 - 2]));
    // the rock steps: W.steps[1] of them, PATH.gap apart, the first W.steps[0] metres before the end. What they rise is taken off the
    // walking part round them, so the way comes out where it did, a little gentler between one and the next
    const L = S[n - 1], from = L - W.steps[0], at = Array.from({ length: W.steps[1] }, (_, i) => from + (i + 0.5) * PATH.gap), s1 = Math.min(L, from + (W.steps[1] + 0.5) * PATH.gap), take = (s) => at.reduce((a, k) => a + PATH.rise * smooth(k, k + 0.5, s), 0) - W.steps[1] * PATH.rise * Math.max(0, Math.min(1, (s - from) / (s1 - from)));
    const put = (s) => { let i = 1; while (i < n - 1 && S[i] < s) i++; const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), v = (c) => q[i * 3 - 3 + c] + (q[i * 3 + c] - q[i * 3 - 3 + c]) * f; pts.push({ x: P.x + v(0), z: P.z + v(1), y: v(2) + take(s), s: s + w * 10000 }); };
    const extra = at.flatMap((k) => [k, k + 0.12, k + 0.25, k + 0.38, k + 0.5]), marks = [...S.map((s, i) => [s, i]).filter(([s, i]) => i === n - 1 || !at.some((k) => s > k - 0.2 && s < k + 0.7)), ...extra.map((s) => [s, -1])].sort((a, b) => a[0] - b[0]), now = new Map();
    marks.forEach(([s, i], k) => { put(s); if (i >= 0) now.set(i, k); }); const near = (i) => { while (!now.has(i) && i > 0) i--; return now.get(i) ?? 0; };
    for (const k of at) { const i = pts.findIndex((p) => p.s - w * 10000 >= k - 1e-6), a = pts[i], b = pts[i + 4]; steps.push({ x: a.x, z: a.z, y: a.y, a: Math.atan2(b.x - a.x, b.z - a.z) }); }
    const way = { name: W.name, pts, turns: W.turns.map(near), crest: near(W.crest), steps }; P.ways.push(way);
    for (let i = 0; i < pts.length; i++) { all.push(pts[i]); narrow.push(i >= way.crest && i < pts.length - 1 ? 1 : 0); sharp.push(at.some((k) => Math.abs(pts[i].s - w * 10000 - k - 0.25) < 4.5) ? 1 : 0); } all.at(-1).end = true;
  });
  P.route = P.ways[0].pts; P.turns = P.ways[0].turns; P.crest = P.ways[0].crest; P.steps = P.ways[0].steps; ROUTE.narrow = narrow; ROUTE.sharp = sharp;
  // which side of each stretch the land falls away to (+1 the right going up, -1 the left), for the bed's lean
  ROUTE.dn = new Int8Array(all.length); for (let i = 0; i < all.length - 1; i++) { const a = all[i], b = all[i + 1]; if (a.end) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, mx = (a.x + b.x) / 2 - P.x, mz = (a.z + b.z) / 2 - P.z; ROUTE.dn[i] = massif(mx + nx * 7, mz + nz * 7) < massif(mx - nx * 7, mz - nz * 7) ? 1 : -1; }
  const m = PATH.w + PATH.b; ROUTE.box = [Math.min(...all.map((p) => p.x)) - m, Math.max(...all.map((p) => p.x)) + m, Math.min(...all.map((p) => p.z)) - m, Math.max(...all.map((p) => p.z)) + m];
  for (let i = 0; i < all.length - 1; i++) {
    const a = all[i], b = all[i + 1]; if (a.end) continue;
    for (let gx = Math.floor((Math.min(a.x, b.x) - m) / RG); gx <= Math.floor((Math.max(a.x, b.x) + m) / RG); gx++) for (let gz = Math.floor((Math.min(a.z, b.z) - m) / RG); gz <= Math.floor((Math.max(a.z, b.z) + m) / RG); gz++) { const key = padKey(gx, gz); (ROUTE.grid.get(key) || ROUTE.grid.set(key, []).get(key)).push(i); }
  }
  ROUTE.on = true;
}
// The path at (x, z): { k, y, s }: k how much of the ground is the path's (1 on it, 0 beyond its banks), y its height
// and s how far along it (each way after the first counted on from the next ten thousand)
const _rt = { k: 0, y: 0, s: 0 };
export function routeAt(x, z, out = _rt) {
  out.k = 0; const B = ROUTE.box; if (!ROUTE.on || x < B[0] || x > B[1] || z < B[2] || z > B[3]) return out; const list = ROUTE.grid.get(padKey(Math.floor(x / RG), Math.floor(z / RG))); if (!list) return out;
  const pts = ROUTE.pts, n = list.length, D = _rd.length < n ? (_rd = new Float64Array(n * 2)) : _rd, Q = _rq.length < n ? (_rq = new Float64Array(n * 2)) : _rq, Y = _ry.length < n ? (_ry = new Float64Array(n * 2)) : _ry; let bd = 1e9, bs = 0, bi = 0;
  for (let j = 0; j < n; j++) {
    const i = list[j], a = pts[i], b = pts[i + 1], ex = b.x - a.x, ez = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez))), px = x - a.x - ex * t, pz = z - a.z - ez * t;
    D[j] = Math.sqrt(px * px + pz * pz); Q[j] = a.s + (b.s - a.s) * t; Y[j] = a.y + (b.y - a.y) * t; if (D[j] < bd) { bd = D[j]; bi = i; bs = Q[j]; }
  }
  const slim = ROUTE.narrow[bi], w = slim ? PATH.cw : PATH.w, b = slim ? PATH.cb : PATH.b; if (bd >= w + b) return out;
  // its height: along the nearest stretch, blended over the bends (where the nearest piece of the line changes, so the
  // ground doesn't step); where two legs of a switchback come close, or two ways meet, the ground between them ramps from one to
  // the other. Its bed is worn a little lower in the middle and leans out towards the drop (bed()).
  let hy = 0, hw = 0, wy = 0, wk = 0; const ease = ROUTE.sharp[bi] ? 0.06 : 0.6;   // (hardly blended by a rock step, or it was only a ramp)
  out.k = smooth(w + b, w, bd);
  for (let j = 0; j < n; j++) {
    if (Math.abs(Q[j] - bs) < 14) { const q = Math.exp((bd - D[j]) / ease); hy += (Y[j] + (slim ? 0 : bed(list[j], x, z, D[j]))) * q; hw += q; continue; }
    const k = smooth(PATH.w + PATH.b, PATH.w, D[j]); if (k <= 0) continue;
    wy += Y[j] * k / (D[j] * D[j] + 0.25); wk += k / (D[j] * D[j] + 0.25); out.k = Math.max(out.k, k);
  }
  const k0 = smooth(w + b, w, bd) / (bd * bd + 0.25); out.s = bs; out.y = (hy / hw * k0 + wy) / (k0 + wk); return out;
}
let _rd = new Float64Array(64), _rq = new Float64Array(64), _ry = new Float64Array(64);
function bed(i, x, z, d) {   // (how much lower than the path's line its bed lies at (x, z), d from stretch i's line)
  const a = ROUTE.pts[i], b = ROUTE.pts[i + 1], ex = b.x - a.x, ez = b.z - a.z, side = ((x - a.x) * ez - (z - a.z) * ex) / (Math.hypot(ex, ez) || 1) * ROUTE.dn[i], u = Math.min(1, d / PATH.w);
  return -PATH.camber * Math.max(-PATH.w, Math.min(PATH.w, side)) - PATH.dish * (1 - u * u);
}

// The lie of the land up close: bumps and dips of a few metres to a few tens of metres on top of the broad hills, so the
// ground is never smooth underfoot. Each biome has its own (the reviewer, 16 Nov: the biomes must feel different
// underfoot): the meadows gentle and open, long low swells with hardly a bump; the forest hills broken and rough,
// hummocks and hollows among the trees; the marsh all but flat. Switched on once the sites are laid out (sites.js), so
// it can't move them; their pads stay flat. Nothing finer than ~6 m: the nearest terrain is drawn with a vertex every
// 2 m, and the ground you walk on must match the ground you see.
export const DETAIL = { on: false };
export function setDetail(on) { DETAIL.on = on; }
function detail(x, z, w) {
  const big = noise(x * 0.04 + 31.7, z * 0.04 - 12.9) - 0.5, mid = noise(x * 0.09 - 5.3, z * 0.09 + 44.1) - 0.5, fine = noise(x * 0.16 + 70.2, z * 0.16 - 3.4) - 0.5;
  return w.p * (big * 2.6 + mid * 0.9 + fine * 0.25) + w.y * (big * 8 + mid * 2.8 + fine * 1.2) + w.v * (big * 0.8 + mid * 0.4);   // (the forest's no steeper overall: the slope rule already makes rock of some 40% of it, slopes suite)
}
const MEADOW_SMOOTH = 0.6;   // (how much of the meadows' smaller swells goes once the sites are laid out)

// ---- Height (metres above sea level)
export function rawHeight(x, z, w = null) {
  // (on Olympos the ground is the mountain's, read off its carving: none of the hills' noise is worked out)
  let oly = 0, on = 0; if (PEAK.on) { const dx = x - PEAK.x, dz = z - PEAK.z, d2 = dx * dx + dz * dz; if (d2 < PEAK_OUT * PEAK_OUT) { const d = Math.sqrt(d2); oly = peakGround(x, z, d); on = smooth(PEAK_OUT, PEAK_IN, d); if (on >= 1) return oly; } }
  if (!w) w = biomeWeights(x, z, _hw);
  // (once the sites are laid out, DETAIL, the meadows' smaller swells are mostly smoothed away: open, gentle land)
  const hp = 2.2 + fbm(x * 0.0032, z * 0.0032, 4) * 24 + ((fbm(x * 0.017, z * 0.017, 2) - 0.5) * 3.5          // meadows,
    + (fbm(x * 0.06 + 13, z * 0.06 - 7, 2) - 0.5) * 0.7) * (DETAIL.on ? 1 - MEADOW_SMOOTH : 1);                       // with a gentle unevenness underfoot
  const rise = smooth(0.5, 0.78, w.r);                                                                         // foothills first, ridges deeper in
  const hy = 16 + rise * 18 + (ridged(x * 0.0027 + 4, z * 0.0027 - 2, 4) * 60 + fbm(x * 0.011, z * 0.011, 3) * 14) * (0.25 + 0.75 * rise);   // forest hills
  const hv = -0.15 + (fbm(x * 0.013 + 7, z * 0.013, 3) - 0.5) * 3.6 + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.8;    // marsh: islands and pools
  let h = w.p * hp + w.y * hy + w.v * hv;
  const L = landness(x, z);
  if (DETAIL.on) h += detail(x, z, w) * smooth(1.6, 3.2, L);   // (the beaches stay smooth)
  const beach = 0.6 + fbm(x * 0.02, z * 0.02, 2) * 1.6;
  if (L < 1.6) h = lerp(lerp(-24, beach, smooth(-1.4, 0.15, L)), h, smooth(0.15, 1.6, L));   // shelf → beach → land
  return on > 0 ? lerp(h, oly, on) : h;
}

// Flattened pads for sites (temples, ruins, the starting meadow): registered once, applied on top of the raw height
const PADS = [];   // { x, z, r0, r1, y }
const PAD_CELL = 256, PAD_GRID = new Map();
// (a cell's key as a number, not a string: heightAt is asked thousands of times a frame, and each string was garbage)
const padKey = (i, j) => (i + 4096) * 8192 + (j + 4096);
export function addPad(x, z, r0, r1, y = rawHeight(x, z)) {
  const pad = { x, z, r0, r1, y }; PADS.push(pad);
  for (let i = Math.floor((x - r1) / PAD_CELL); i <= Math.floor((x + r1) / PAD_CELL); i++) for (let j = Math.floor((z - r1) / PAD_CELL); j <= Math.floor((z + r1) / PAD_CELL); j++) {
    const k = padKey(i, j); (PAD_GRID.get(k) || PAD_GRID.set(k, []).get(k)).push(pad);
  }
  return pad;
}
// (a pad taken away again: the Labyrinth's old field, which the places laid out after it were measured by, sites.js)
export function removePad(pad) { PADS.splice(PADS.indexOf(pad), 1); for (const l of PAD_GRID.values()) { const i = l.indexOf(pad); if (i >= 0) l.splice(i, 1); } }
export function heightAt(x, z) {
  let h = rawHeight(x, z);
  const cell = PAD_GRID.get(padKey(Math.floor(x / PAD_CELL), Math.floor(z / PAD_CELL)));
  if (cell) for (const p of cell) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r1) { const t = smooth(p.r0, p.r1, d); h = lerp(p.y, h, t); } }
  const cv = CAVE_GRID.get(padKey(Math.floor(x / PAD_CELL), Math.floor(z / PAD_CELL)));
  if (cv) for (const c of cv) h = caveGround(c, x, z, h);
  if (RIVER_HOOK.h) h = RIVER_HOOK.h(x, z, h);   // (the river's channel and valley, cut last: river.js)
  if (DEAD_HOOK.h) h = DEAD_HOOK.h(x, z, h);   // (and the Dead Lands' bowl and crags, far from it: dead-form.js)
  return LAIR_HOOK.h ? LAIR_HOOK.h(x, z, h) : h;   // (and the burnt shoulder the Chimera has its lair on, in the far south: lair-form.js)
}
// The river (river.js) lays its course once the sites are placed and then carves its channel into the height and
// colours its banks through these, so the generator needn't import it (river.js reads the land from here)
export const RIVER_HOOK = { h: null, c: null };
export function setRiverHook(h, c) { RIVER_HOOK.h = h; RIVER_HOOK.c = c; }
// The Dead Lands round the Labyrinth (dead-form.js), shaped and coloured the same way, after every other place is fixed
const DEAD_HOOK = { h: null, c: null };
export function setDeadHook(h, c) { DEAD_HOOK.h = h; DEAD_HOOK.c = c; }
// and the Chimera's burnt shoulder of mountain (lair-form.js), the last of all
const LAIR_HOOK = { h: null, c: null };
export function setLairHook(h, c) { LAIR_HOOK.h = h; LAIR_HOOK.c = c; }

// ---- The Giants' caves (sites.js places them, after everything else, so nothing moves): each in a hill of its own on a
// hillside, rounded and wooded, with a cliff on its downhill face and the cave's mouth at the cliff's foot. A heightfield
// can't hollow out a hill, so the ground is cut down to the cave's floor under the chamber, its mouth and the cliff over
// it, and the hill's rock over them is a mesh (structures.js cave(), cave.js) drawn in the terrain's own material, its
// top following the hill (caveHill) and coloured by groundColor, so nothing shows where it meets the ground round it.
// Everything is measured in a cave's own frame: u across, v out of the mouth, from the middle of the mouth's floor (the
// site's point), heights from its floor (the site's y).
//   VC the chamber's middle, RX and RZ its half widths at the floor, HC its height; MZ where the cliff stands over the
//   mouth, WM half the passage's width and HM its height; the hill's middle (HZ), radius (HR) and height (HH); how far
//   beyond the walls the ground is still cut down (MARGIN: past the mesh's walls even where the noise pushes them out, so
//   the 2 m terrain mesh never pokes into the chamber) and over how many metres it comes back up to the hill (RAMP).
export const CAVE_FORM = { VC: -8.5, RX: 7.2, RZ: 8.2, HC: 8.6, MZ: 2.6, WM: 3.9, HM: 7.4, HZ: -10, HR: 46, HH: 13.5, MARGIN: 3.8, RAMP: 1.6 };
export const CAVES = [];
export const CAVE = { cut: true };   // (off: the hill whole, as the mesh over the cave sees it and the grass grows on it)
const CAVE_GRID = new Map(), CF = CAVE_FORM;
// (at: its place among CAVES, by which the workers know it: a cave moved somewhere else keeps its own)
export function addCave(x, z, y, rot, seed, at = CAVES.length) {
  const c = { x, z, y, rot, cs: Math.cos(rot), sn: Math.sin(rot), seed, reach: -CF.HZ + CF.HR * 1.22 }; CAVES[at] = c;
  for (let i = Math.floor((x - c.reach) / PAD_CELL); i <= Math.floor((x + c.reach) / PAD_CELL); i++) for (let j = Math.floor((z - c.reach) / PAD_CELL); j <= Math.floor((z + c.reach) / PAD_CELL); j++) {
    const k = padKey(i, j); (CAVE_GRID.get(k) || CAVE_GRID.set(k, []).get(k)).push(c);
  }
  return c;
}
// (a cave's hill taken away again, the land there as it was: the southern one, moved to the north by sites.js)
export function removeCave(c) { for (const l of CAVE_GRID.values()) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } }
// world → the cave's frame [u, v]; and back
export const caveLocal = (c, x, z) => { const dx = x - c.x, dz = z - c.z; return [dx * c.cs - dz * c.sn, dx * c.sn + dz * c.cs]; };
export const caveWorld = (c, u, v) => [c.x + u * c.cs + v * c.sn, c.z - u * c.sn + v * c.cs];
// how far out from the chamber's middle a point is, as a share of the chamber's floor outline there (1 on the wall at
// the floor); the outline wobbles with the noise, so no two caves are the same oval
export function caveRho(c, u, v) {
  const du = u / CF.RX, dv = (v - CF.VC) / CF.RZ, a = Math.atan2(dv, du);
  return Math.hypot(du, dv) / (1 + 0.24 * (noise(Math.cos(a) * 1.4 + c.seed, Math.sin(a) * 1.4 - c.seed) - 0.5));
}
// where the cliff's foot runs (v along u): out in front of the mouth, curving back on either side
export const caveCliff = (c, u) => CF.MZ + 0.4 - 0.03 * u * u + (noise(u * 0.11 + c.seed, 5.3) - 0.5) * 3.2 + (noise(u * 0.37 - c.seed, 8.1) - 0.5) * 1.1;
// signed distance (m, roughly) from the cut-down ground's edge: the chamber and passage grown by MARGIN, and a band
// across the cliff's face; negative inside
export function caveCut(c, u, v) {
  const ch = (caveRho(c, u, v) - 1) * CF.RX, pa = Math.max(Math.abs(u) - CF.WM, CF.VC - v, v - CF.MZ - 1), vc = caveCliff(c, u);
  return Math.min(Math.min(ch, pa) - CF.MARGIN, Math.max(Math.abs(u) - 12, vc - 4.5 - v, v - vc - 2.6));
}
// the cave's floor: rising a little towards the back, never quite level
export const caveFloor = (c, u, v) => c.y + 0.55 * smooth(CF.VC + 2, CF.VC - CF.RZ, v) + (noise(u * 0.3 + c.seed, v * 0.3) - 0.5) * 0.3;
// The hill: a rounded mound behind the mouth (its outline and top lumpy with noise) that merges with any higher ground
// round it (a soft maximum, so there's no crease), cut away in front by the cliff, which dies away to either side into
// the hill's flanks. base is the land as it was (with the site's levelled pad in front of the mouth).
export function caveHill(c, u, v, base) {
  const du = u, dv = v - CF.HZ, a = Math.atan2(dv, du), R = CF.HR * (1 + 0.36 * (noise(Math.cos(a) * 1.2 - c.seed, Math.sin(a) * 1.2 + c.seed) - 0.5));
  const q = Math.hypot(du, dv) / R; if (q >= 1) return base;
  const top = c.y + (CF.HH + (fbm(u * 0.045 + c.seed, v * 0.045 - c.seed, 3) - 0.5) * 6) * (1 - q * q) ** 2;
  const k = 5, hh = Math.max(k - Math.abs(top - base), 0) / k, hill = Math.max(top, base) + hh * hh * k * 0.25;
  const vc = caveCliff(c, u), cl = smooth(vc + 2.4, vc - 0.3, v), side = smooth(8, 17, Math.abs(u)), w = cl + (1 - cl) * side;
  return base + (hill - base) * w;
}
// the ground at (x, z) round cave c, from the land as it was (h): the hill, cut down to the floor in the cave
export function caveGround(c, x, z, h) {
  const [u, v] = caveLocal(c, x, z); if (u * u + (v - CF.HZ) * (v - CF.HZ) > c.reach * c.reach) return h;
  const hill = caveHill(c, u, v, h); if (!CAVE.cut) return hill;
  const cd = caveCut(c, u, v); return cd >= CF.RAMP ? hill : lerp(caveFloor(c, u, v), hill, smooth(0, CF.RAMP, cd));
}
// how far into a cave (x, z) lies, for the colour of its floor: [inside (0 outside … 1 within the walls), depth (0 at the
// mouth … 1 at the back)], or null away from the caves
export function caveIn(x, z) {
  const cv = CAVE_GRID.get(padKey(Math.floor(x / PAD_CELL), Math.floor(z / PAD_CELL))); if (!cv) return null;
  for (const c of cv) {
    const [u, v] = caveLocal(c, x, z); if (Math.abs(u) > 16 || v < CF.VC - CF.RZ - 6 || v > CF.MZ + 31) continue;
    const ch = (caveRho(c, u, v) - 1) * CF.RX, pa = Math.max(Math.abs(u) - CF.WM, CF.VC - v, v - CF.MZ - 0.5), d = Math.min(ch, pa);
    // (the trodden earth runs out of the mouth and fades a few metres beyond it, and a path worn by his feet goes on down
    // the hill from there, wandering a little)
    const apron = smooth(CF.MZ + 9, CF.MZ + 2, v) * smooth(CF.WM + 3, CF.WM - 0.5, Math.abs(u)) * smooth(CF.VC, CF.MZ - 2, v);
    const path = smooth(1.5, 0.7, Math.abs(u - (noise(v * 0.08 + c.seed, 2.2) - 0.5) * 2.2)) * smooth(CF.MZ + 30, CF.MZ + 22, v) * smooth(CF.MZ + 4, CF.MZ + 8, v) * (0.75 + 0.25 * noise(u * 0.6, v * 0.6));
    return [Math.max(smooth(1.5, -1.0, d), apron * 0.75, path * 0.6), smooth(CF.MZ, CF.VC - CF.RZ * 0.7, v)];
  }
  return null;
}

// ---- Steepness: one measure for everything that depends on it (bare rock on steep ground, where plants may grow, what
// lies about), so they can never disagree. Grade is rise over run, measured across 8 m (4 m either side), so a hillside
// counts and a hummock doesn't. Above ROCK_GRADE (47%, about 25°) the ground is bare rock: no grass, flowers, bushes or
// trees grow there, and only stones lie on it. So that the rock's edge isn't a clean line along the slope, noise lowers
// the limit here and there (rockLimit, never above ROCK_GRADE): ragged tongues of rock reach a little way down onto
// gentler ground, while everything steeper than ROCK_GRADE is rock without exception (tester feedback, 15 and 16 Oct).
export const ROCK_GRADE = 0.47;
export function slopeGrade(x, z) { return Math.hypot(heightAt(x + 4, z) - heightAt(x - 4, z), heightAt(x, z + 4) - heightAt(x, z - 4)) / 8; }
export const rockLimit = (x, z) => ROCK_GRADE - 0.06 * smooth(0.42, 0.72, fbm(x * 0.07 + 13, z * 0.07 - 29, 2));
export const isRock = (x, z) => heightAt(x, z) > 0.3 && slopeGrade(x, z) > rockLimit(x, z);

// Worn paths across the meadows: thin winding lines of bare earth (where a warped noise crosses its middle), some 2-3 m
// wide, broken into stretches so they wander off and fade rather than net the whole plain; only on gentle ground in
// Pedias. 0 off a path, 1 on one. (The grass grows thin on them too: terrain-worker.js grassTex.)
export function meadowPath(x, z, w = biomeWeights(x, z, _mw)) {
  if (w.p < 0.3) return 0;
  const wx = x + (noise(x * 0.01 + 5, z * 0.01) - 0.5) * 60, wz = z + (noise(x * 0.01, z * 0.01 - 9) - 0.5) * 60;
  const n = Math.abs(noise(wx * 0.0045 + 17, wz * 0.0045 - 3) - 0.5), line = smooth(0.0085, 0.004, n);
  return line > 0 ? line * smooth(0.42, 0.55, noise(x * 0.006 - 30, z * 0.006 + 12)) * smooth(0.3, 0.6, w.p) : 0;
}
// The trails through the forest of Yleos (the user, 22 Dec: "a little bit more thick, the forest… still having nice paths around"): two
// families of long winding lines, each where a warped noise crosses its middle, that meet and part, some 60 to 150 m between
// them; nothing grows on one or within arm's reach of it (flora.js), and the floor is trodden to bare earth. How far (x, z) lies
// from the middle of the nearest, in metres (99: none near, or not in the forest): TRAIL.w half its width.
export const TRAIL = { w: 1.25, soft: 1.1 };
const lineOff = (x, z, f, a, b) => { const n = noise(x * f + a, z * f + b), gx = noise((x + 1.5) * f + a, z * f + b) - n, gz = noise(x * f + a, (z + 1.5) * f + b) - n; return Math.abs(n - 0.5) / Math.max(Math.hypot(gx, gz) / 1.5, 0.0009); };
export function trailOff(x, z, w = biomeWeights(x, z, _mw)) {
  if (w.y < 0.4 || w.v > 0.35) return 99;
  const wx = x + (noise(x * 0.045 + 3, z * 0.045) - 0.5) * 9, wz = z + (noise(x * 0.045, z * 0.045 - 7) - 0.5) * 9;
  return Math.min(lineOff(wx, wz, 0.0052, 217.3, -91.7), lineOff(wx, wz, 0.0041, -63.1, 148.9)) + smooth(0.55, 0.4, w.y) * 3;   // (closing up as the forest ends)
}
// ---- Ground colour (linear-ish RGB 0..1), from biome weights, height, slope and a few noise layers
const C = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const PAL = {
  meadow: C(0x5b8a32), meadow2: C(0x6f9a3a), golden: C(0xb0a24e), dry: C(0x8f8a42), sunlit: C(0x86a23c), path: C(0x8a7650),
  forest: C(0x2a2a1b), moss: C(0x2f4a24), needles: C(0x4f3520), humus: C(0x1f1b13), fern: C(0x34431f), trail: C(0x6d5a42), trail2: C(0x33291c),
  mud: C(0x2f2a1d), marshMoss: C(0x3a4424), reedy: C(0x4f5833), pool: C(0x1d2018),
  soil: C(0x6b5a3f), sand: C(0xd9c48e), wetSand: C(0xb8a272), seabed: C(0x9c8c62), rock: C(0x7f786d), rock2: C(0x6a645b), snow: C(0xc6c8ca), scree: C(0x7d776d), track: C(0x6f6655),
  maquis: C(0x3f4d24), maquis2: C(0x55482c), lime: C(0x64635f), lime2: C(0x9a9890), ochre: C(0x7d6342), rust: C(0x6e4a36), darkRock: C(0x3c3a36), scree2: C(0x9d968a), alpine: C(0x6c6f45), pines: C(0x2f3b22), track2: C(0x877c64),   // (Olympos)   // (snow a little blue-grey: pure white burned out in the sun)
  caveEarth: C(0x3f3528), caveRock: C(0x4d4740),
};
// how much darker a cave's floor and walls are the deeper in they lie (0 at the mouth, 1 at the back): the light from
// the mouth falls off (the sky's light on everything else isn't shadowed, so the darkness has to be in the colour)
export const caveShade = (d) => 1 - 0.74 * d;
const mix3 = (o, a, t) => { o[0] += (a[0] - o[0]) * t; o[1] += (a[1] - o[1]) * t; o[2] += (a[2] - o[2]) * t; return o; };
export function groundColor(x, z, h, slope, w = biomeWeights(x, z, _gw), out = [0, 0, 0]) {
  // Each biome its own ground (the reviewer, 16 Nov: the biomes must look different underfoot; the terrain shader adds
  // each one's own texture over these, terrain.js floorGround).
  // Pedias: sunny green meadow with golden fields, brighter sunlit swards, dry patches and worn paths of bare earth
  const pc = PAL.meadow.slice(); mix3(pc, PAL.meadow2, fbm(x * 0.05, z * 0.05, 2)); mix3(pc, PAL.sunlit, smooth(0.55, 0.72, fbm(x * 0.011 - 21, z * 0.011 + 6, 2)) * 0.5);
  mix3(pc, PAL.golden, smooth(0.56, 0.66, fbm(x * 0.006 + 40, z * 0.006, 3)) * 0.85);
  mix3(pc, PAL.dry, smooth(0.5, 0.7, fbm(x * 0.02 - 9, z * 0.02, 2)) * 0.45);
  if (w.p > 0.05) mix3(pc, PAL.path, meadowPath(x, z) * 0.8);
  // Yleos: a dark loam of humus, deep green moss in patches, rusty needle litter under the conifers and the odd fern
  // bed, varied at two scales so the forest floor never reads as one colour
  const yc = PAL.forest.slice(); mix3(yc, PAL.humus, smooth(0.45, 0.7, fbm(x * 0.09 - 3, z * 0.09 + 11, 2)) * 0.7);
  mix3(yc, PAL.moss, smooth(0.42, 0.68, fbm(x * 0.04 + 5, z * 0.04, 2)) * 0.85); mix3(yc, PAL.needles, smooth(0.5, 0.68, fbm(x * 0.03, z * 0.03 + 8, 2)) * 0.75);
  mix3(yc, PAL.fern, smooth(0.6, 0.75, fbm(x * 0.018 + 70, z * 0.018 - 40, 2)) * 0.6);
  if (w.y > 0.4) { const t = trailOff(x, z, w); if (t < 4) { mix3(yc, PAL.trail2, smooth(4, 1.6, t) * 0.55); mix3(yc, PAL.trail, smooth(TRAIL.w + TRAIL.soft, TRAIL.w * 0.6, t) * (0.62 + 0.3 * noise(x * 0.35, z * 0.35))); } }   // (the trails, darker and damp along their edges)
  // Valtos: wet mud, dark green-brown, marsh moss and reedy tussocks, and darker sodden hollows where water stands
  const vc = PAL.mud.slice(); mix3(vc, PAL.marshMoss, fbm(x * 0.06, z * 0.06, 2)); mix3(vc, PAL.reedy, smooth(0.55, 0.7, fbm(x * 0.02 + 3, z * 0.02, 2)) * 0.5);
  mix3(vc, PAL.pool, smooth(0.55, 0.7, fbm(x * 0.035 - 13, z * 0.035 + 2, 2)) * 0.7);
  out[0] = pc[0] * w.p + yc[0] * w.y + vc[0] * w.v; out[1] = pc[1] * w.p + yc[1] * w.y + vc[1] * w.v; out[2] = pc[2] * w.p + yc[2] * w.y + vc[2] * w.v;
  // beaches and seabed (not in the swamp, which goes straight into the water)
  const sandy = (1 - w.v * 0.9) * smooth(2.6 + fbm(x * 0.03, z * 0.03, 2) * 1.2, 1.2, h);
  mix3(out, h < 0.3 ? PAL.wetSand : PAL.sand, sandy);
  if (h < -0.6) mix3(out, PAL.seabed, smooth(-0.6, -4, h));
  // bare rock on steep ground (the slope rule above): broken up by noise into patches of exposed rock of different
  // greys, with stony soil showing here and there, never one flat colour; just below the limit a fringe of bare earth,
  // patchy too, so the edge is ragged rather than a line
  // out[3] says how much of the rock surface the terrain shader lays over the colour (cracks, layers, relief)
  const gr = h > 0.3 ? slopeGrade(x, z) : 0, lim = rockLimit(x, z); out[3] = 0;
  if (gr > lim - 0.12) {
    const n = fbm(x * 0.09 + 17, z * 0.09 - 3, 3);
    if (gr > lim) { const rk = PAL.rock2.slice(); mix3(rk, PAL.rock, smooth(0.35, 0.65, n)); mix3(rk, PAL.scree, smooth(0.55, 0.8, fbm(x * 0.21 + 3, z * 0.21, 2)) * 0.6); mix3(rk, PAL.soil, smooth(0.42, 0.25, n) * 0.45); mix3(out, rk, 0.82 + 0.18 * smooth(lim, lim + 0.2, gr)); out[3] = 1; }
    else mix3(out, PAL.soil, smooth(lim - 0.12, lim, gr) * smooth(0.38, 0.62, n) * 0.7);
  }
  // on Olympos, the zones of a Greek massif: maquis, green and brown scrub, on its skirts between the trees and clinging to the
  // gentler rock; the pines' dark floor on the benches; above them a thin stony turf on the ledges; then bare grey limestone, in
  // patches of ochre and rust, its beds showing pale and dark by turns, its ridges bleached and dark streaks down its faces where
  // the water runs; pale scree fanned out under the cliffs; and the snow lying as it does in June: deep in the gullies, along the
  // ledges under the walls and in the lee of the crests, never a cap. A ridge or a gully is told by how much higher or lower the
  // ground stands than the ground 12 m round it.
  if (PEAK.on && h > 60 && Math.hypot(x - PEAK.x, z - PEAK.z) < PEAK.r) {
    const n = fbm(x * 0.015 + 4, z * 0.015, 3), n2 = fbm(x * 0.045 - 7, z * 0.045 + 3, 2), rk = out[3], soft = Math.min(1 - rk * 0.6, smooth(lim + 0.3, lim - 0.05, gr)), hh = h + (n - 0.5) * 40;   // (soft: the gentle ground, fading out over the cliff's lip rather than at the slope rule's line, which the far ground's coarse mesh draws as teeth)
    const cv = h - (heightAt(x + 12, z) + heightAt(x - 12, z) + heightAt(x, z + 12) + heightAt(x, z - 12)) / 4;   // (+ on ridges, - in gullies)
    mix3(out, PAL.pines, soft * smooth(70, 120, h) * smooth(300, 250, hh) * 0.75);   // (the pines' dark floor: from afar, where no tree is drawn, it reads as the woods)
    mix3(out, PAL.alpine, soft * smooth(245, 285, hh) * smooth(430, 370, hh) * (0.65 + 0.3 * smooth(0.3, 0.6, n2)));   // (the turf)
    // the rock: its beds (their lie is the carving's, tools/olympos.mjs tilt), a few metres each, the stains and the streaks
    const u = h + (x - PEAK.x) * 0.1 - (z - PEAK.z) * 0.055 + (fbm((x - PEAK.x) * 0.005 + 2, (z - PEAK.z) * 0.005 + 8, 2) - 0.5) * 44, bed = 0.5 + 0.5 * Math.sin((u + (n2 - 0.5) * 7) * 0.739), thick = noise(u * 0.045 + 7.7, n * 2), face = smooth(0.7, 1.3, slope);
    const ls = PAL.lime.slice(); mix3(ls, PAL.lime2, smooth(0.45, 0.7, thick) * 0.4 + smooth(1, 5, cv) * 0.45); mix3(ls, PAL.ochre, smooth(0.52, 0.7, n) * 0.55); mix3(ls, PAL.rust, smooth(0.6, 0.74, n2) * smooth(0.6, 0.4, thick) * 0.5);
    const worn = face * (0.22 + 0.78 * smooth(0.42, 0.62, n2 * 0.6 + n * 0.4));   // (the beds stand out in places and are weathered away in others: even all over, a cliff read as striped cloth)
    mix3(ls, PAL.lime2, smooth(0.66, 0.95, bed) * 0.4 * worn); mix3(ls, PAL.darkRock, smooth(0.3, 0.05, bed) * 0.42 * worn);
    mix3(ls, PAL.darkRock, smooth(0.57, 0.74, noise(Math.atan2(z - PEAK.z, x - PEAK.x) * 70 + 5.1, h * 0.012 - 2.3)) * 0.5 * smooth(1, 2, slope));   // (the streaks: long down the faces, narrow across)
    mix3(out, ls, rk * smooth(62, 105, h));
    mix3(out, n2 > 0.5 ? PAL.maquis : PAL.maquis2, smooth(62, 110, h) * smooth(290, 225, hh) * (0.6 * soft * smooth(0.35, 0.6, n2) + 0.85 * rk * smooth(1.5, 0.75, gr) * smooth(0.34, 0.5, fbm(x * 0.05 + 9, z * 0.05, 2))));   // (the scrub, in patches over the gentler rock too)
    mix3(out, ls, soft * smooth(355, 415, hh) * 0.75); mix3(out, PAL.scree2, soft * smooth(340, 400, h) * smooth(0.4, 0.65, n2) * 0.5);   // (above the turf no green: stony ground)
    mix3(out, PAL.scree2, smooth(0.6, -3, cv) * smooth(1.05, 0.72, slope) * smooth(0.36, 0.5, slope) * smooth(90, 190, h) * smooth(0.34, 0.56, n2) * 0.75);   // (the fans of fallen stone)
    const dark = 1 - 0.26 * smooth(-1, -8, cv) * smooth(80, 140, h); out[0] *= dark; out[1] *= dark; out[2] *= dark;
    // (from a hundred metres under the snow line in the deepest gullies, on every ledge above it, and in streaks down the steeper
    // rock where a hollow or a bed holds it)
    const y = h + (n - 0.5) * 60 + smooth(-1.5, -7, cv) * 75 - smooth(1.5, 6, cv) * 60, high = smooth(PEAK.snow - 25, PEAK.snow + 25, y);
    const snow = high * Math.max(smooth(1.25, 0.8, slope) * smooth(0.24, 0.36, n2 + smooth(-0.5, -4, cv) * 0.3 - smooth(1, 5, cv) * 0.12), smooth(4, 1.8, slope) * smooth(0.4, 0.62, smooth(-0.3, -3.5, cv) * 0.6 + bed * 0.25 + n2 * 0.35));
    const top = smooth(26, 20, Math.hypot(x - PEAK.x, z - PEAK.z)) * smooth(0.46, 0.56, fbm(x * 0.11 + 5, z * 0.11 - 2, 2));   // (and in drifts on the summit's floor)
    const lies = Math.max(snow, top); mix3(out, PAL.snow, lies); out[3] *= 1 - lies;
  }
  // the path up it: a worn track of packed earth and small stones over its whole width (where the slope rule makes it
  // rock, the rock surface stays, as everywhere: one rule), the snow on it trodden thin, and a fainter band of dust either side, so it still shows from afar, where the
  // terrain's vertices lie further apart than it is wide, winding up the face
  if (ROUTE.on && routeAt(x, z).k + routeAt(x + 5, z).k + routeAt(x - 5, z).k + routeAt(x, z + 5).k + routeAt(x, z - 5).k > 0) {
    const k = routeAt(x, z).k, wide = Math.max(routeAt(x + 5, z).k, routeAt(x - 5, z).k, routeAt(x, z + 5).k, routeAt(x, z - 5).k, k), t = Math.max(smooth(0.5, 0.95, k) * 0.88, wide * 0.22);
    const tr = PAL.track.slice(); mix3(tr, PAL.track2, smooth(0.35, 0.65, fbm(x * 0.4 + 3, z * 0.4 - 8, 2)));
    mix3(out, tr, t);
  }
  // in a Giant's cave: bare earth and rock underfoot, darker the deeper in; out of its mouth the earth his feet have worn
  const cin = CAVES.length && CAVE.cut ? caveIn(x, z) : null;
  if (cin && cin[0] > 0) {
    const n = fbm(x * 0.21 + 7, z * 0.21 - 3, 2), e = PAL.caveEarth.slice(); mix3(e, PAL.caveRock, smooth(0.38, 0.68, n));
    mix3(out, e, cin[0]); const k = 1 - (1 - caveShade(cin[1])) * cin[0]; out[0] *= k; out[1] *= k; out[2] *= k; out[3] = Math.max(out[3], cin[0] * smooth(0.3, 0.75, n) * 0.8);
  }
  if (RIVER_HOOK.c) RIVER_HOOK.c(x, z, h, out);   // (the river's bed and banks: river.js)
  if (DEAD_HOOK.c) DEAD_HOOK.c(x, z, h, out);   // (ash and cracked clay: dead-form.js)
  if (LAIR_HOOK.c) LAIR_HOOK.c(x, z, h, out);   // (burnt green-black rock, rust and the pale crust round the flames: lair-form.js)
  const j = 0.94 + hash2(Math.floor(x * 2), Math.floor(z * 2)) * 0.08;   // tiny per-vertex jitter breaks banding
  out[0] *= j; out[1] *= j; out[2] *= j;
  return out;
}
