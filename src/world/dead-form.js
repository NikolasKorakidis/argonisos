// The Dead Lands: the country round the Labyrinth (the user, 19 Dec: "I want you to move the labyrinth … everything is dead
// around it, and it's been through wars, and some signs that everybody who's been there died before … behind a hill, so
// it's not visible when we are spawning"). A bowl in the far eastern hills, open to the sea behind, shut off from the
// meadows by a crescent of burnt crags higher than anything the Labyrinth shows; one road climbs out of the green
// country, goes over the crags by a gap in them, and winds down across the old battlefield to the gate.
// This is the part the workers share (no three.js): the land's form, how dead each place is (deadAt), its colour, and
// the road. What stands on it is deadlands.js. Laid by sites.js once everything else is placed, so nothing moves.
import { fbm, noise, ridged, hash2, setDeadHook } from './gen.js';
import { smooth, lerp, clamp, angDiff } from '../util/math.js';

// The middle of the Labyrinth, the height of its floor, and the way its gate looks (27° north of west: at the gap in the
// crags, which no place in the meadows lies behind, so the crags and not the gap stand between them and it)
const DX = -0.891, DZ = -0.454;
export const DEAD = { on: false, x: 1130, z: -580, y: 33, gate: Math.atan2(DZ, DX), r: 640, crest: 109, pass: 73, terrace: 6.5 };
// A place in the bowl by the gate's own axes: v metres out of the gate's side from the middle, u to the left of that line
// (looking in from the gap: to the right)
export const deadWorld = (u, v) => [DEAD.x + DX * v - DZ * u, DEAD.z + DZ * v + DX * u];
export const deadLocal = (x, z) => { const dx = x - DEAD.x, dz = z - DEAD.z; return [-DZ * dx + DX * dz, DX * dx + DZ * dz]; };

// ---- The land's form: the Labyrinth's flat floor, the shelf its great stair comes down from, the battlefield, the inner
// cliffs, the crest and its long outer back, by how far out (r) and which way round from the gate (a, signed)
const DEG = Math.PI / 180;
// the burial mounds of the armies, on the battlefield ([u, v, radius, height]); kept off the road and the gate's avenue
export const MOUNDS = [[-58, 176, 11, 4.2], [-82, 160, 8.5, 3], [74, 168, 12, 4.6], [98, 138, 8, 2.8], [-112, 122, 9.5, 3.4]];
function crags(x, z, r, a, h) {
  const A = Math.abs(a) / DEG;
  // the plain's edge, wandering; further out before the gate, where the battles were fought
  const wob = (fbm(x * 0.013 + 3.1, z * 0.013 - 8.7, 3) - 0.5) * 46 + (noise(x * 0.06, z * 0.06 + 4) - 0.5) * 9, R = r + wob;
  const front = smooth(52, 18, A), rp = lerp(162, 200, front), rc = lerp(252, 292, front);
  // how much of the crescent there is this way: whole on the meadows' side, dying away to either end (a < 0: south)
  const K = a < 0 ? smooth(118, 92, A) : smooth(98, 62, A), w = clamp(R > rc ? (R - rc) / 7 : (rc - R) / 1.1, 0, 32), gap = smooth(19 + w, 10 + w * 0.6, A + (noise(x * 0.03 + 9, z * 0.03) - 0.5) * 4);   // (the gap opens out into a valley behind, and before it, so from the crest the whole of the bowl lies open)
  // the battlefield: rising a little from the gate's shelf, hummocky, pitted
  const out = smooth(126, 158, r);
  const plain = DEAD.y + DEAD.terrace * smooth(118, 137, r) * (a < 0 ? smooth(112, 88, A) : smooth(112, 88, A)) + (r > 137 ? (r - 137) * 0.035 : 0) * K + ((fbm(x * 0.03 - 5, z * 0.03 + 2, 3) - 0.5) * 5 + (noise(x * 0.11, z * 0.11) - 0.5) * 0.9) * out;
  // the crest: teeth and saddles along it, the gap where the road goes over; its teeth are the inner side's and the
  // top's, and the back behind them is smooth
  const tooth = smooth(rc + 34, rc, R), teeth = (ridged(x * 0.016 + 3, z * 0.016 - 7, 3) - 0.5) * 19 * tooth + (fbm(x * 0.011, z * 0.011 + 5, 2) - 0.5) * 20;
  const top = lerp(DEAD.crest + (a > 0 ? -6 : 3) * smooth(20, 60, A) + teeth, DEAD.pass + (fbm(x * 0.03, z * 0.03, 2) - 0.5) * 3, gap);
  // inside, up from the plain in broken steps: gentle at the gap, crags elsewhere, with gullies running down
  const gully = (noise(a * 11 + 2, R * 0.012) - 0.5) * 26 * smooth(0, 1, (R - rp) / 30), t = clamp((R + gully * (1 - gap) - rp) / (rc - rp), 0, 1);
  const st = t * 3.2, step = (Math.floor(st) + smooth(0.28, 0.72, st - Math.floor(st))) / 3.2, face = lerp(lerp(t * t * (3 - 2 * t), Math.min(1, step), 0.55), t ** 2.1, gap);   // (at the gap it drops from the brink, so from there you look down on the whole field)
  const inner = lerp(plain, top, face);
  // beyond the crest: a long even back, gentle enough for grass and woods (never as steep as the slope rule's rock), down
  // to wherever it meets the hills as they were; on the north it stops short of the sea
  const cone = top - 0.29 * Math.max(0, R - rc), kk = Math.max(14 - Math.abs(cone - h), 0) / 14, back = lerp(h, Math.max(cone, h) + kk * kk * 3.5, a < 0 ? smooth(600, 520, r) : lerp(smooth(395, 300, R), smooth(600, 520, r), front));
  const crescent = R < rc ? inner : back;
  // where there's no crescent: the plain eases into the natural land, a bank down to the sea's cliffs
  const open = lerp(plain, h, smooth(150, 232, R));
  return lerp(open, crescent, K);
}
function form(x, z, h) {
  const dx = x - DEAD.x, dz = z - DEAD.z, r = Math.hypot(dx, dz); if (r > 600) return h;
  if (r < 118) return DEAD.y;
  let y = crags(x, z, r, angDiff(Math.atan2(dz, dx), DEAD.gate), h);
  // (the shelf before the gate level across, so the great stair comes down it straight and the avenue runs true)
  const [u, v] = deadLocal(x, z); if (v > 100 && v < 205) y = lerp(y, DEAD.y + DEAD.terrace * smooth(118, 137, r) + Math.max(0, v - 137) * 0.02, smooth(38, 20, Math.abs(u)) * smooth(204, 180, v));
  for (const [mu, mv, mr, mh] of MOUNDS) { const d = Math.hypot(u - mu, v - mv); if (d < mr) y += mh * (1 - (d / mr) ** 2) ** 2; }
  // craters and old trenches, where the ground is fairly open: one in three of a 30 m grid's squares has one
  if (r > 146 && r < 216 && Math.abs(u) > 24) for (let i = Math.floor(x / 30) - 1; i <= Math.floor(x / 30) + 1; i++) for (let j = Math.floor(z / 30) - 1; j <= Math.floor(z / 30) + 1; j++) {
    if (hash2(i + 711, j - 93) > 0.36) continue; const cr = 4 + hash2(i + 5, j + 811) * 4.5, d = Math.hypot(x - (i + 0.25 + 0.5 * hash2(i - 31, j + 7)) * 30, z - (j + 0.25 + 0.5 * hash2(i + 77, j - 19)) * 30) / cr;
    if (d < 1.6) y += smooth(216, 196, r) * ( -cr * 0.22 * smooth(1, 0.15, d) + cr * 0.07 * smooth(0.6, 1, d) * smooth(1.6, 1, d));
  }
  return y;
}

// ---- The road: from the meadows' edge up the green hills, over the gap and down to the head of the avenue. Its line is
// a smooth curve through these points ([x, z] outside; [u, v] inside the crags), its height the land's own along it,
// evened out and never steeper than GRADE; cut into the slopes and banked up over the hollows (W half its width).
const GRADE = 0.23, W = 3.3, RG = 24;
export const ROAD_W = W;
export const ROAD = { pts: [], s: [], grid: new Map(), len: 0, head: 0, gap: 0, box: [0, 0, 0, 0] };   // (pts [x, z, y]; s: metres from its foot; gap: the index where it crosses the crest; head: of its last point, the avenue's)
const VIA = [[566, -628], [604, -644], [640, -644], [676, -630], [710, -628], [740, -642], [760, -668], [776, -696], [802, -714], [834, -717]];
const INNER = [[0, 297], [16, 290], [38, 276], [52, 256], [50, 234], [34, 218], [10, 208], [-10, 198], [-11, 184], [0, 172], [0, 160]];   // (off to the side from the brink, and down across the slope under it)
const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function layRoad(land) {
  const V = [...VIA, ...INNER.map(([u, v]) => deadWorld(u, v))], P = []; let carry = 0;
  for (let i = 0; i < V.length - 1; i++) {
    const a = V[Math.max(0, i - 1)], b = V[i], c = V[i + 1], d = V[Math.min(V.length - 1, i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]);
    for (; carry < L; carry += 3) P.push([catmull(a[0], b[0], c[0], d[0], carry / L), catmull(a[1], b[1], c[1], d[1], carry / L), 0]); carry -= L;
  }
  const n = P.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  let y = P.map(([x, z]) => land(x, z)); const y0 = y[0], y1 = y[n - 1];
  for (let k = 0; k < 14; k++) y = y.map((v, i) => (i === 0 ? y0 : i === n - 1 ? y1 : (y[i - 1] + v * 2 + y[i + 1]) / 4));
  const lo = [...y], hi = [...y]; for (let i = 1; i < n; i++) { const g = (s[i] - s[i - 1]) * GRADE; lo[i] = Math.min(lo[i], lo[i - 1] + g); hi[i] = Math.max(hi[i], hi[i - 1] - g); }
  for (let i = n - 2; i >= 0; i--) { const g = (s[i + 1] - s[i]) * GRADE; lo[i] = Math.min(lo[i], lo[i + 1] + g); hi[i] = Math.max(hi[i], hi[i + 1] - g); }
  let top = 0; for (let i = 0; i < n; i++) { P[i][2] = (lo[i] + hi[i]) / 2; if (P[i][2] > P[top][2]) top = i; }
  ROAD.pts = P; ROAD.s = s; ROAD.len = s[n - 1]; ROAD.gap = top; ROAD.head = n - 1; ROAD.grid.clear();
  for (let i = 0; i < n - 1; i++) for (let a = Math.floor((P[i][0] - RG) / RG); a <= Math.floor((P[i][0] + RG) / RG); a++) for (let b = Math.floor((P[i][1] - RG) / RG); b <= Math.floor((P[i][1] + RG) / RG); b++) { const k = a * 4096 + b; (ROAD.grid.get(k) || ROAD.grid.set(k, []).get(k)).push(i); }
  ROAD.box = [Math.min(...P.map((p) => p[0])) - RG, Math.max(...P.map((p) => p[0])) + RG, Math.min(...P.map((p) => p[1])) - RG, Math.max(...P.map((p) => p[1])) + RG];
}
// the nearest of the road to (x, z): d metres from its middle line, y its height there, s how far along; null beyond reach
const _rd = { d: 0, y: 0, s: 0, side: 0 };
export function roadAt(x, z) {
  const b = ROAD.box; if (!ROAD.len || x < b[0] || x > b[1] || z < b[2] || z > b[3]) return null;
  const L = ROAD.grid.get(Math.floor(x / RG) * 4096 + Math.floor(z / RG)); if (!L) return null;
  let best = 1e9; for (const i of L) { const p = ROAD.pts[i], q = ROAD.pts[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez), 0, 1), ox = x - p[0] - ex * t, oz = z - p[1] - ez * t, d = ox * ox + oz * oz;
    if (d < best) { best = d; _rd.y = p[2] + (q[2] - p[2]) * t; _rd.s = ROAD.s[i] + (ROAD.s[i + 1] - ROAD.s[i]) * t; _rd.side = ex * oz - ez * ox > 0 ? 1 : -1; } }
  _rd.d = Math.sqrt(best); return _rd;
}
let bare = false;
function height(x, z, h) {
  if (bare) return h;
  const dx = x - DEAD.x, dz = z - DEAD.z; if (dx * dx + dz * dz > DEAD.r * DEAD.r) return h;
  const y = form(x, z, h), q = roadAt(x, z); if (!q) return y;
  const bank = Math.min(16, 4 + Math.abs(y - q.y) * 1.9), k = smooth(W + bank, W, q.d) * smooth(0, 14, q.s) * smooth(0, 10, ROAD.len - q.s);
  return k > 0 ? lerp(y, q.y, k) : y;
}

// The land's height at (x, z) without any of this, as it was before: for what older saves left there (game/resettle.js)
export function landWas(x, z, land) { bare = true; const h = land(x, z); bare = false; return h; }

// ---- How dead the land is at (x, z): 0 the green hills, 1 nothing lives. Its edge is ragged, tongues of ash running
// out between the last trees; it reaches to just beyond the crest (so from the meadows the crags' back is wooded hills
// like any other), to the sea on the far side, and some way down the road, so you cross into it before you see why.
export function deadAt(x, z) {
  const dx = x - DEAD.x, dz = z - DEAD.z, r2 = dx * dx + dz * dz; if (!DEAD.on || r2 > DEAD.r * DEAD.r) return 0;
  const r = Math.sqrt(r2), a = angDiff(Math.atan2(dz, dx), DEAD.gate) / DEG, A = Math.abs(a);
  const reach = lerp(a < 0 ? lerp(262, 246, smooth(60, 120, A)) : lerp(262, 236, smooth(60, 120, A)), 318, smooth(38, 12, A));
  const rag = (fbm(x * 0.021 + 11, z * 0.021 - 5, 3) - 0.5) * 62 + (noise(x * 0.13, z * 0.13) - 0.5) * 12;
  let k = smooth(reach + 22, reach - 16, r + rag);
  if (k < 1) { const q = roadAt(x, z); if (q) k = Math.max(k, smooth(22, 7, q.d + rag * 0.28) * smooth(ROAD.len * 0.3, ROAD.len * 0.46, q.s)); }   // (the blight runs down the road)
  return k;
}

// (and how much of its air hangs round a place, for the sky seen from there: a broad even ease, no edge to it)
export const deadAir = (x, z) => (DEAD.on ? smooth(410, 240, Math.hypot(x - DEAD.x, z - DEAD.z)) : 0);
// (the air of the place itself, for the weather, the light and the mist: open country's, not the forest's it was cut from,
// whose green-teal fog stood in the bowl and in the Labyrinth's corridors: w, a place's biome weights, changed in place)
export const openAir = (w, x, z) => { const k = deadAir(x, z); if (k > 0) { w.p += (w.y + w.v) * k; w.y *= 1 - k; w.v *= 1 - k; } return w; };

// ---- The ground's colour: ash and bone-pale clay, cracked; scorched black in places, dried blood-brown in others; the
// road paler, trodden to dust. The crags are burnt dark.
const C = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const PAL = { ash: C(0x6d665c), pale: C(0x988d7c), bone: C(0xb8a98c), char: C(0x1f1c1a), blood: C(0x4a2a22), crag: C(0x47433f), crag2: C(0x5f5954), soot: C(0x2b2927), road: C(0xbfb199), road2: C(0x9a8d78), rut: C(0x5a5147) };
const mix3 = (o, a, t) => { o[0] += (a[0] - o[0]) * t; o[1] += (a[1] - o[1]) * t; o[2] += (a[2] - o[2]) * t; return o; };
function colour(x, z, h, out) {
  const k = deadAt(x, z), q = roadAt(x, z), rd = q ? q.d : 99, rk = q ? roadK(x, z) : 0;
  if (k <= 0 && rk <= 0) return;
  if (k > 0) {
    const n = fbm(x * 0.035 + 2, z * 0.035 - 7, 3), n2 = fbm(x * 0.12 - 3, z * 0.12 + 9, 2), c = PAL.ash.slice();
    mix3(c, PAL.pale, smooth(0.42, 0.62, n)); mix3(c, PAL.bone, smooth(0.6, 0.74, n) * 0.75); mix3(c, PAL.char, smooth(0.56, 0.7, fbm(x * 0.024 - 31, z * 0.024 + 14, 3)) * 0.95); mix3(c, PAL.blood, smooth(0.6, 0.74, fbm(x * 0.05 + 60, z * 0.05 + 3, 2)) * 0.7); mix3(c, PAL.char, smooth(0.62, 0.8, n2) * 0.3);
    if (out[3] > 0) { const r = PAL.crag.slice(); mix3(r, PAL.crag2, smooth(0.4, 0.66, n2)); mix3(r, PAL.soot, smooth(0.5, 0.7, n) * 0.7); mix3(c, r, out[3] * 0.92); }
    const wet = smooth(2.2, 0.6, h); mix3(c, PAL.char, wet * 0.35); mix3(out, c, k * (1 - smooth(-0.5, -3, h) * 0.7));
  }
  if (rk > 0) { const c = PAL.road2.slice(); mix3(c, PAL.road, smooth(0.35, 0.62, fbm(x * 0.3 + 4, z * 0.3, 2))); mix3(c, PAL.rut, smooth(0.75, 0.2, Math.abs(rd - 1.35)) * 0.5); mix3(out, c, rk * 0.9); out[3] *= 1 - rk * 0.8; }
}

// how much of the road's trodden dust lies at (x, z): ragged at its edges, coming in over its first metres from the meadow
export function roadK(x, z) { const q = roadAt(x, z); return q && q.d < W + 2.4 ? smooth(W + 1.2, W - 0.6, q.d + (noise(x * 0.5, z * 0.5) - 0.5) * 1.6) * smooth(0, 26, q.s) : 0; }

// Laid by sites.js when every other place is fixed. land: the height as it is now, for the road's own line.
export function layDeadLands(land) { DEAD.on = true; layRoad((x, z) => form(x, z, land(x, z))); setDeadHook(height, colour); }
