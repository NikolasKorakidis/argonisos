#!/usr/bin/env node
// Carves Olympos and writes it into src/world/olympos-land.js: node tools/olympos.mjs (some twenty seconds; --raw <folder> also
// leaves the bare grids there, for a look at them without the game). The mountain is too much work to shape in the game at every
// height asked for: its ridges, its beds, the water that cut it and the stone that fell from it are worked out here once, on a grid
// 2 m apart, and the game reads heights off what is left (src/world/olympos.js). Always the same mountain: dice of its own, and
// nothing in it but the land it stands on, its river's line and the numbers below.
//
// It is made after the true Olympos: Mytikas, the highest, and beside it Stefani, the Throne of Zeus, a comb of teeth over a wall
// 150 m sheer; Skolio and Profitis Ilias at the two ends of the crest, each a summit of its own; the Plateau of the Muses under the
// throne, and along the wall's foot the ledges climbers call the Zonaria, which the way up follows; the gorge of the Enipeas, where
// the river comes down in its falls. How: a skeleton of ridges with the spurs and gullies down their sides; the whole stepped in
// beds of limestone, thick and thin, tilted and broken by faults, each a cliff over a bench; the cliffs cut up into blocks along
// their joints; then rain and rockfall by turns, the water cutting down where it gathers (stream power), stone lying at the angle
// its bed holds it at and falling to the benches under the cliffs. The ways up and the river are laid first and the land drawn to
// them after every step, so a path crosses the mountain where the mountain lets it through.
// Everything is measured from the summit in a frame of its own: s to the right and t towards you, seen from where the game starts.
import { writeFileSync, mkdirSync } from 'node:fs';
import { rawHeight, noise, fbm, ridged, hash2, landness, biomeWeights, PEAK } from '../src/world/gen.js';
import { SITES } from '../src/world/sites.js';
import { RIVER } from '../src/world/river.js';
import { ROAD } from '../src/world/dead-form.js';
import { smooth, lerp, clamp } from '../src/util/math.js';

const OUT = new URL('../src/world/olympos-land.js', import.meta.url), raw = process.argv.includes('--raw') ? process.argv[process.argv.indexOf('--raw') + 1] : null;
const PX = SITES.peak.x, PZ = SITES.peak.z, C = 2, R = 560, N = (R * 2) / C + 1, NN = N * N, id = (i, j) => j * N + i, TOP = 602;
const world = (s, t) => [PX + s * 0.711 - t * 0.704, PZ + s * 0.704 + t * 0.711], local = (x, z) => [(x - PX) * 0.711 + (z - PZ) * 0.704, (z - PZ) * 0.711 - (x - PX) * 0.704];
const each = (f) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) f(id(i, j), PX - R + i * C, PZ - R + j * C, i, j); };
const D0 = new Float32Array(NN); each((k, x, z) => { D0[k] = Math.hypot(x - PX, z - PZ); });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', ...a);

// ---- the land it stands on: the hills as they are without it, and the last of the old massif's foothills, which the river's and
// the Dead Lands' road's own ground was measured by (so both lie as they did where they leave the mountain)
PEAK.on = false;
function foothills(x, z) {
  const dx = x - PX, dz = z - PZ, d = Math.hypot(dx, dz) / 540; if (d >= 1) return 0;
  const a = Math.atan2(dz, dx), A = 1.9007, wa = a + (fbm(x * 0.004 + 7, z * 0.004 - 3, 2) - 0.5) * 0.9, s = 0.75 + d * 2.4, cx = Math.cos(wa) * s, cz = Math.sin(wa) * s;
  const r1 = 1 - Math.abs(noise(cx + 3.1, cz - 7.7) * 2 - 1), r2 = 1 - Math.abs(noise(cx * 2.3 - 5.2, cz * 2.3 + 1.9) * 2 - 1), crest = Math.min(1, (r1 * r1 * 0.75 + r2 * r2 * 0.25) * 1.15);
  const da = Math.abs(Math.atan2(Math.sin(a - A), Math.cos(a - A))), side = smooth(0.5, 0.8, da), gully = (0.21 + 0.21 * smooth(0.22, 0.5, da) + 0.08 * side) * Math.pow(1 - crest, 1.3 - 0.2 * side);
  const dd = (Math.hypot(d, 0.2) - 0.2) / (Math.hypot(1, 0.2) - 0.2) * (1 + 0.25 * smooth(1.6, 2.8, da)), w = biomeWeights(x, z);
  return 480 * (Math.pow(Math.max(0, 1 - dd), 1.55) * (1 - gully) + (ridged(x * 0.018, z * 0.018, 3) - 0.5) * (0.05 + 0.02 * side) * smooth(0.95, 0.25, d)) * (1 - w.v) * (1 - 0.75 * w.p * smooth(0.5, 0.85, d));
}
// (their small bumps were lower on the massif than off it: gen.js detail(), the forest's)
const bumps = (x, z) => { const w = biomeWeights(x, z), a = noise(x * 0.04 + 31.7, z * 0.04 - 12.9) - 0.5, b = noise(x * 0.09 - 5.3, z * 0.09 + 44.1) - 0.5, c = noise(x * 0.16 + 70.2, z * 0.16 - 3.4) - 0.5; return w.p * (a * 2.6 + b * 0.9 + c * 0.25) + w.y * (a * 8 + b * 2.8 + c * 1.2) + w.v * (a * 0.8 + b * 0.4); };
const was = (x, z) => { const L = landness(x, z); return rawHeight(x, z) + (foothills(x, z) - bumps(x, z) * 0.7 * smooth(0.95, 0.7, Math.hypot(x - PX, z - PZ) / 540) * smooth(1.6, 3.2, L)) * smooth(0.15, 1.6, L); };
// (its rim, where it gives way to them: from RING0 out, and sooner round the road, whose own ground is left alone)
const RING0 = 405, RING1 = 522, under = new Float32Array(NN), rim = new Float32Array(NN), road = ROAD.pts.filter(([x, z]) => Math.hypot(x - PX, z - PZ) < 560);
each((k, x, z) => { const d = D0[k]; if (d < RING0 - 25) return; under[k] = was(x, z); rim[k] = smooth(RING0, RING1, d); if (d < 535 && x > PX) { let m = 1e9; for (const [a, b] of road) m = Math.min(m, (a - x) ** 2 + (b - z) ** 2); rim[k] = Math.max(rim[k], smooth(80, 34, Math.sqrt(m)) * smooth(RING0 - 25, RING0 + 25, d)); } }); log('the land under it');

// ---- the ridges' crests, [s, t, height]
const RIDGES = [
  // Profitis Ilias, the crest to Mytikas, the notch behind it, Stefani's comb, the gap, Skolio, and the long south shoulder
  [[-168, 30, 450], [-132, 22, 426], [-104, 12, 442], [-76, 4, 474], [-52, 0, 532], [-26, 2, 584], [0, 0, 604], [24, -6, 588], [34, -9, 577], [46, -11, 592], [62, -16, 601], [84, -14, 590], [106, -6, 562], [130, 10, 456], [172, 30, 494], [190, 58, 440], [208, 92, 376], [232, 150, 292], [250, 225, 210], [240, 310, 142], [212, 390, 94], [175, 465, 48]],
  [[-168, 30, 450], [-212, 84, 322], [-246, 150, 240], [-264, 235, 168], [-262, 320, 108], [-244, 405, 60]],   // the west shoulder
  [[-168, 30, 450], [-232, -15, 290], [-305, -50, 165], [-390, -85, 78]],
  [[-52, 0, 532], [-60, -90, 335], [-82, -185, 180], [-118, -290, 80], [-146, -380, 36]],   // the ribs of the north face
  [[62, -16, 598], [76, -100, 325], [100, -200, 165], [115, -320, 70]],
  [[172, 30, 494], [234, 0, 315], [306, -45, 192], [390, -85, 105], [470, -130, 60]],   // the east
  [[-108, 88, 392], [-116, 165, 340], [-140, 235, 276], [-172, 310, 192], [-190, 380, 104]],   // either side of the river's gorge
  [[60, 70, 372], [34, 150, 346], [26, 215, 304], [14, 285, 232], [-4, 350, 150], [-24, 410, 80]],
  [[208, 92, 376], [290, 95, 225], [380, 112, 130], [480, 125, 70]],
  // the pillars of the Throne's wall and of Mytikas's own faces, so neither is a smooth curtain
  [[-10, 14, 592], [-20, 34, 512], [-26, 50, 440]], [[16, 10, 588], [20, 34, 492], [22, 50, 430]], [[58, -8, 594], [58, 18, 500], [62, 42, 416]], [[88, -6, 584], [96, 20, 478], [102, 44, 400]],
  [[-14, -14, 592], [-30, -34, 530], [-44, -58, 470]], [[14, -12, 590], [20, -40, 520], [14, -66, 470]], [[70, -20, 594], [84, -52, 470]],
];
const fall = (d) => 70 * (1 - Math.exp(-d / 18)) + 215 * (1 - Math.exp(-d / 105)) + 0.7 * d;   // (how far below its crest a ridge's side lies, d metres out: sheer first, then easing)

// ---- the river: the level of its water at every sample of its line (river.js), down the mountain in four falls; from the last
// one's foot on as it always was (DOWN: every second sample from the 126th)
const DOWN = [49.35, 42.74, 35.85, 30.12, 23.85, 22.92, 22.77, 22.5, 22.06, 21.48, 20.75, 19.92, 18.87, 18.14, 17.66, 17.27, 16.85, 16.35, 16.09, 16.09, 16.09, 16.09, 16.08, 16.08, 16.08, 16.08, 16.08, 16.07, 16.07, 16.07, 16.06, 16.05, 16.03, 15.96, 15.83, 15.61, 15.31, 14.91, 14.45, 13.9, 13.5, 13.1, 12.72, 12.34, 11.99, 11.9, 11.79, 11.68, 11.57, 11.47, 11.29, 11.29, 11.29, 11.28, 11.26, 11.21];
const HIGH = [[0, 282], [13, 277], [21, 205], [37, 200], [47, 130], [67, 125], [75, 62], [125, 52.2]], NR = 236, LEVEL = new Float32Array(NR);
for (let i = 0; i < NR; i++) {
  if (i >= 126) { const f = (i - 126) / 2, a = Math.floor(f); LEVEL[i] = lerp(DOWN[a], DOWN[Math.min(DOWN.length - 1, a + 1)], f - a); continue; }
  let a = 0; while (HIGH[a + 1][0] < i) a++; LEVEL[i] = lerp(HIGH[a][1], HIGH[a + 1][1], (i - HIGH[a][0]) / (HIGH[a + 1][0] - HIGH[a][0]));
}

// ---- the ways [s, t, height]: where a height is given it is held, and between two the way climbs evenly. The first from the foot
// of the south shoulder up its zigzags to the saddle under Skolio, along the Zonaria under the Throne's wall, round Mytikas to its
// north face, up that in two turns to the notch, and through it onto the top; from the saddle a second to Skolio; from the end of
// the ledges a third over the Muses' plateau to Profitis Ilias. steps: rock steps a metre high, [how far before the end, how many].
const WAYS = [
  { name: 'mytikas', crest: [34, -8], steps: [38, 3], p: [[170, 478, null], [205, 430], [245, 385], [266, 338], [232, 326], [190, 342], [168, 328], [204, 298], [250, 282], [278, 250], [242, 238], [208, 246], [188, 226], [220, 204], [254, 190], [268, 164], [242, 150], [212, 160], [196, 146], [220, 126], [250, 118], [252, 102], [216, 100, 352], [180, 90], [150, 76, 374], [118, 62], [84, 54], [44, 54, 408], [4, 58, 418], [-30, 58, 430], [-60, 46, 443],
    [-77, 18], [-80, -16], [-68, -50], [-38, -74], [-4, -80], [26, -75], [40, -62], [28, -51], [4, -55], [-24, -50], [-41, -36], [-26, -27], [6, -35], [28, -31], [39, -20], [34, -8, 578], [30, 8], [22, 20], [9, 25], [3, 17], [1, 8, TOP]] },
  { name: 'skolio', crest: null, steps: [22, 2], p: [[216, 100, 352], [244, 82], [258, 46], [246, 10], [220, -18], [190, -28], [178, -14], [196, 4], [188, 22], [178, 27, 491], [172, 30, 491]] },
  { name: 'ilias', crest: null, steps: [20, 2], p: [[4, 58, 418], [-22, 74], [-52, 82, 396], [-84, 82, 392], [-114, 82, 392], [-142, 76, 400], [-174, 64, 416], [-198, 40, 432], [-190, 20, 440], [-175, 27, 448], [-168, 30, 448]] },
];
const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function lay(w) {
  const V = w.p, pts = [];
  for (let i = 0; i < V.length - 1; i++) {
    const a = V[Math.max(0, i - 1)], b = V[i], c = V[i + 1], d = V[Math.min(V.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2));
    for (let k = 0; k < n; k++) pts.push([cat(a[0], b[0], c[0], d[0], k / n), cat(a[1], b[1], c[1], d[1], k / n), k ? undefined : b[2]]);
  }
  pts.push([...V.at(-1)]); if (pts[0][2] === null) pts[0][2] = was(...world(pts[0][0], pts[0][1]));
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let a = 0; for (let i = 1; i < pts.length; i++) if (pts[i][2] !== undefined) { const g = (pts[i][2] - pts[a][2]) / (S[i] - S[a]); for (let k = a + 1; k < i; k++) pts[k][2] = pts[a][2] + g * (S[k] - S[a]); log('  ' + w.name, pts[a].map(Math.round).join(), 'to', pts[i].map(Math.round).join() + ':', Math.round(S[i] - S[a]), 'm at', g.toFixed(2)); a = i; }
  // (the grade eased from one stretch to the next)
  for (let q = 0; q < 6; q++) { const y = pts.map((p) => p[2]); for (let i = 1; i < pts.length - 1; i++) if (i > 3 && i < pts.length - 4) pts[i][2] = (y[i - 1] + y[i] + y[i + 1]) / 3; }
  return pts;
}
const ways = WAYS.map(lay);

// ---- how near each point of the grid lies to a line, and the line's height there
function near(list, rad) {
  const D = new Float32Array(NN).fill(1e9), Y = new Float32Array(NN), r = rad / C;
  for (const [x, z, y] of list) { const ci = (x - PX + R) / C, cj = (z - PZ + R) / C; for (let j = Math.max(0, Math.ceil(cj - r)); j <= Math.min(N - 1, cj + r); j++) for (let i = Math.max(0, Math.ceil(ci - r)); i <= Math.min(N - 1, ci + r); i++) { const d = Math.hypot(i - ci, j - cj) * C, k = id(i, j); if (d < D[k]) { D[k] = d; Y[k] = y; } } }
  return { D, Y, list };
}
const path = near(ways.flat().map(([s, t, y]) => [...world(s, t), y]), 90), river = near(Array.from({ length: NR }, (_, i) => [RIVER.X[i], RIVER.Z[i], LEVEL[i]]), 80);

// ---- the skeleton
const h = new Float32Array(NN);
const toSeg = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], f = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey), 0, 1); return [Math.hypot(x - a[0] - ex * f, y - a[1] - ey * f), f]; };
const softMax = (a, b, k) => { const q = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + q * q * k * 0.25; };
each((k, x, z) => {
  const d0 = D0[k]; if (d0 > RING1) { h[k] = under[k]; return; }
  let [s, t] = local(x, z), y = -1e9; const wa = smooth(14, 60, d0);
  s += wa * ((fbm(x * 0.011 + 3, z * 0.011, 3) - 0.5) * 46 + (noise(x * 0.045, z * 0.045 + 7) - 0.5) * 12); t += wa * ((fbm(x * 0.011 - 9, z * 0.011 + 5, 3) - 0.5) * 46 + (noise(x * 0.045 + 4, z * 0.045) - 0.5) * 12);
  RIDGES.forEach((P, q) => {
    let m = -1e9, L = 0; const n = q + 1;
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i], B = P[i + 1], [d, f] = toSeg(s, t, A, B), l = Math.hypot(B[0] - A[0], B[1] - A[1]), u = L + f * l + n * 977, along = lerp(A[0], B[0], f); L += l;
      if (lerp(A[2], B[2], f) + (n === 1 ? 16 : 0) - fall(d * 0.73) < Math.max(m, y - 8)) continue;   // (too far below the rest to show, whatever its gullies)
      // (spurs and gullies side by side down from the crest, the finer ones only on the upper mountain)
      const sd = (s - A[0]) * (B[1] - A[1]) - (t - A[1]) * (B[0] - A[0]) > 0 ? 1 : -1, g1 = 1 - Math.abs(noise(u / 62 + sd * 31.7, n * 7.3 + d * 0.004) * 2 - 1), g2 = 1 - Math.abs(noise(u / 27 + sd * 11.3, n * 3.1 + d * 0.007) * 2 - 1);
      const gg = (g1 * g1 - 0.45) * lerp(0.34, 0.22, smooth(90, 200, d)) + (g2 * g2 - 0.45) * 0.13 * smooth(60, 150, d) * smooth(260, 160, d);
      const tooth = n === 1 && along > 40 && along < 112 ? (Math.abs(((along / 12.5 + 0.35 * noise(s * 0.09, 7)) % 1) * 2 - 1) - 0.35) * 24 : 0;   // (the comb)
      m = Math.max(m, lerp(A[2], B[2], f) + tooth - fall(d * (1 - gg * smooth(6, 60, d))));
    }
    y = softMax(y, m, 7);
  });
  y = softMax(y, 28 + 0.36 * (530 - d0), 26);   // (the wooded skirts it stands on)
  y += (ridged(x * 0.012 + 1, z * 0.012 - 4, 3) - 0.5) * lerp(38, 9, smooth(170, 300, d0)) * smooth(20, 110, d0);
  y = lerp(y, 392 - (t - 70) * 0.05, smooth(1.25, 0.75, Math.hypot((s + 110) / 54, (t - 76) / 32)));   // (the Plateau of the Muses)
  h[k] = rim[k] > 0 ? lerp(Math.max(y, 28), under[k], rim[k]) : y;
});
log('the skeleton');

// ---- what is done to it
// (the land drawn to pass through a line's heights, the shape round it kept: what it misses the line by is spread out from it)
function pull(L, rad, hold = 0) {
  const B = 16, bins = new Map(), r = (rad * 1.3) / C;
  for (const [x, z, y] of L.list) { const u = (x - PX + R) / C, v = (z - PZ + R) / C, i = Math.round(u), j = Math.round(v); if (i < 0 || j < 0 || i >= N || j >= N) continue; const q = [u, v, y - h[id(i, j)]];
    for (let a = Math.floor((u - r) / B); a <= (u + r) / B; a++) for (let b = Math.floor((v - r) / B); b <= (v + r) / B; b++) { const k = a * 4096 + b; (bins.get(k) || bins.set(k, []).get(k)).push(q); } }
  each((k, x, z, i, j) => { const d = L.D[k]; if (d > rad) return; const l = bins.get(Math.floor(i / B) * 4096 + Math.floor(j / B)); if (!l) return; let a = 0, w = 0; for (const q of l) { const e = (q[0] - i) ** 2 + (q[1] - j) ** 2, g = 1 / ((e + 1) * (e + 1)); a += q[2] * g; w += g; } h[k] += (a / w) * smooth(rad, hold, d); });
}
const free = (k, a, b) => (1 - rim[k]) * smooth(2.6, a, path.D[k]) * smooth(4, b, river.D[k]) * smooth(18, 25, D0[k]);   // (how far a point may be worked: not in the ring, on a way, by the water or on the summit's floor)
// (the ground at a point moved along the slope: n metres further up the hill, or down it)
const slide = (o, k, i, j, n) => { const gx = o[k + 1] - o[k - 1], gz = o[k + N] - o[k - N], g = Math.hypot(gx, gz) || 1, u = clamp(i + (gx / g) * n / C, 0, N - 1.01), v = clamp(j + (gz / g) * n / C, 0, N - 1.01), a = u | 0, b = v | 0, p = u - a, q = v - b, w = id(a, b); return (o[w] * (1 - p) + o[w + 1] * p) * (1 - q) + (o[w + N] * (1 - p) + o[w + N + 1] * p) * q; };
const inner = (f) => each((k, x, z, i, j) => { if (i && j && i < N - 1 && j < N - 1 && D0[k] < RING1) f(k, x, z, i, j); });
// buttresses and flutes: the face pushed out and in along it, by ridged noise L metres across
function flutes(A, L, seed, lo = 0) { const o = h.slice(); inner((k, x, z, i, j) => { const f = o[k] < lo ? 0 : A * free(k, 11, 14); if (f <= 0) return; const r = 1 - Math.abs(noise((i * C) / L + seed, (j * C) / L - seed) * 2 - 1); h[k] = slide(o, k, i, j, (r * r - 0.4) * f); }); }
// joints: the face cut up into blocks some L metres across, each standing out or back by its own share
function joints(A, L, seed, lo = 0) {
  const o = h.slice(); inner((k, x, z, i, j) => {
    const f = o[k] < lo ? 0 : A * free(k, 6, 12); if (f <= 0) return; const X = (i * C) / L, Z = (j * C) / L, cx = Math.floor(X), cz = Math.floor(Z); let b1 = 9, b2 = 9, v1 = 0, v2 = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = cx + a, w = cz + b, e = (q + 0.15 + 0.7 * hash2(q + seed, w) - X) ** 2 + (w + 0.15 + 0.7 * hash2(q, w + seed * 3) - Z) ** 2, v = hash2(q + seed * 7, w - seed); if (e < b1) { b2 = b1; v2 = v1; b1 = e; v1 = v; } else if (e < b2) { b2 = e; v2 = v; } }
    h[k] = slide(o, k, i, j, (lerp((v1 + v2) / 2, v1, smooth(0, 0.16, Math.sqrt(b2) - Math.sqrt(b1))) - 0.5) * 2 * f);
  });
}
// the beds: where each begins (BEDS, metres up through them), how far they lie over or under that here (tilt: they dip across the
// massif, are bent a little and are broken by faults) and how strongly they show (strong). Each is a cliff and over it a bench: high up
// the cliffs are two thirds of it, on the skirts nearly all, the benches there all but level, for the woods to stand on
const BEDS = [-90, -64, -38, -16, 8, 34, 60, 88, 128, 182, 232, 286, 330, 384], tilt = new Float32Array(NN), strong = new Float32Array(NN);
each((k, x, z) => { const u = x - PX, v = z - PZ, f = noise(u * 0.0065 + 12, v * 0.0065 + 40) * 4 + (noise(u * 0.03, v * 0.03) - 0.5) * 0.35, n = Math.floor(f); tilt[k] = u * 0.1 - v * 0.055 + (fbm(u * 0.005 + 2, v * 0.005 + 8, 2) - 0.5) * 44 + (n + smooth(0.46, 0.54, f - n)) * 21; strong[k] = lerp(0.7, 1, smooth(0.3, 0.44, noise(u * 0.0095 + 31, v * 0.0095 - 17))); });
const bedAt = (u) => { for (let q = 0; q < BEDS.length - 1; q++) if (u >= BEDS[q] && u < BEDS[q + 1]) return q; return -1; }, cliffOf = (y) => lerp(0.66, 0.88, smooth(350, 260, y));
function stepped() { each((k) => { const y = h[k], u = y + tilt[k], q = bedAt(u); if (q < 0) return; const T = BEDS[q + 1] - BEDS[q], f = (u - BEDS[q]) / T, a = lerp(0.24, 0.19, smooth(350, 260, y)), b = cliffOf(y), g = f < a ? (f / a) * b : b + ((f - a) / (1 - a)) * (1 - b); h[k] = y + (g - f) * T * strong[k] * (1 - rim[k]) * smooth(520, 420, y); }); }
// and the thin ones in a cliff's face: ledges a few metres apart where it is steep
function strata() { const o = h.slice(); inner((k, x, z, i, j) => { const f = 0.75 * smooth(0.9, 1.6, Math.hypot(o[k + 1] - o[k - 1], o[k + N] - o[k - N]) / (2 * C)) * free(k, 5, 9); if (f <= 0) return; const T = 8.5, u = (o[k] + tilt[k]) / T + (noise(i * C * 0.02, j * C * 0.02) - 0.5) * 1.6, q = u - Math.floor(u); h[k] += ((q < 0.62 ? (q / 0.62) * 0.2 : 0.2 + ((q - 0.62) / 0.38) * 0.8) - q) * T * f; }); }
// the summit's floor (the altar, the ruin and the title's ledge stand on it), the river's channel and the ways' benches, held
function hold() {
  pull(river, 14, 3); pull(path, 12, 3);
  each((k, x, z) => {
    const d0 = D0[k]; if (d0 < 32) { const rr = 19.5 + 11 * (noise(x * 0.06 + 9, z * 0.06) - 0.5); h[k] = lerp(TOP + 1.2 - d0 * d0 * 0.0075, Math.min(h[k], TOP + 1 - (d0 - rr) * 0.2), smooth(rr, rr + 3, d0)); }
    const d = river.D[k]; if (d < 26) { const w = river.Y[k], hi = d < 4 ? w - 0.4 : w + (d - 4) * 2.6; h[k] = lerp(Math.min(h[k], hi), h[k], smooth(14, 26, d)); if (d < 8) h[k] = Math.max(h[k], w - 0.4 + smooth(3, 8, d) * 1.2); }
    const p = path.D[k]; if (p < 12) { const y = path.Y[k]; h[k] = lerp(clamp(h[k], y - 2.2 * Math.max(0, p - 3.2), y + 4.5 * Math.max(0, p - 3.2)), h[k], smooth(6, 12, p)); }
  });
}
// running water: every point drains to a neighbour, out over the rim or into the river; what gathers cuts down (stream power, solved
// from the foot up, so it never cuts under what it runs to)
const fixed = new Uint8Array(NN); each((k, x, z, i, j) => { if (!i || !j || i === N - 1 || j === N - 1 || D0[k] > 526 || rim[k] > 0.97 || river.D[k] < 4) fixed[k] = 1; });
const NB = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, 1, Math.SQRT2]];
const to = new Int32Array(NN), order = new Int32Array(NN), area = new Float32Array(NN), fallen = new Float32Array(NN);
function drain() {   // (a flood from what is fixed, the lowest first: hollows fill and spill)
  const heap = new Int32Array(NN + 1), seen = new Uint8Array(NN), lev = new Float32Array(NN); let n = 0, o = 0;
  const push = (k) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (lev[heap[p]] <= lev[k]) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
  const pop = () => { const r = heap[0], k = heap[--n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && lev[heap[c + 1]] < lev[heap[c]]) c++; if (lev[heap[c]] >= lev[k]) break; heap[i] = heap[c]; i = c; } heap[i] = k; return r; };
  for (let k = 0; k < NN; k++) if (fixed[k]) { seen[k] = 1; lev[k] = h[k]; to[k] = k; push(k); }
  while (n) { const k = pop(), i = k % N, j = (k / N) | 0; order[o++] = k; for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = id(a, b); if (seen[q]) continue; seen[q] = 1; lev[q] = Math.max(h[q], lev[k] + 1e-3); to[q] = k; push(q); } }
  for (let k = 0; k < NN; k++) { if (fixed[k] || lev[k] > h[k] + 2e-3) continue; let b = 0; for (const [di, dj, l] of NB) { const q = k + dj * N + di, s = ((h[k] - h[q]) / l) * (0.9 + 0.2 * hash2(k, q & 1023)); if (s > b) { b = s; to[k] = q; } } }
}
function water(K) {
  drain(); area.fill(C * C); for (let q = NN - 1; q >= 0; q--) { const k = order[q]; if (to[k] !== k) area[to[k]] += area[k]; }
  for (let q = 0; q < NN; q++) { const k = order[q], r = to[k]; if (fixed[k] || h[k] <= h[r]) continue; const f = (K * lerp(0.2, 1, smooth(170, 330, h[k])) * Math.pow(area[k], 0.45)) / C; h[k] = lerp(h[k], (h[k] + f * h[r]) / (1 + f), smooth(5, 16, path.D[k])); }
}
// falling stone: whatever stands steeper than it holds comes down to the lowest neighbour. A cliff-making bed holds all but upright,
// the softer rock between them less, and fallen stone lies at its own angle (gentle low down, where earth and roots have bound it)
const holds = (k) => { const y = h[k]; if (y > 400) return 1; const u = y + tilt[k], q = bedAt(u); return q >= 0 && u > BEDS[q] - 1 && u < BEDS[q] + cliffOf(y) * (BEDS[q + 1] - BEDS[q]) + 1 ? strong[k] : 0; };
function rockfall(times, rate = 0.22) {
  const d = new Float32Array(NN);
  for (let it = 0; it < times; it++) {
    d.fill(0);
    inner((k) => { if (fixed[k]) return; const y = h[k], tan = lerp(lerp(0.36, 0.66, smooth(250, 340, y)), lerp(y > 330 ? 1.3 : 0.7, 4.2, holds(k)), 1 - smooth(0.5, 3, fallen[k])); let mx = 0, m = -1; for (const [di, dj, l] of NB) { const q = k + dj * N + di, e = y - h[q] - tan * C * l; if (e > mx) { mx = e; m = q; } } if (m < 0) return; const a = mx * rate * smooth(3, 9, Math.min(path.D[k], path.D[m])); d[k] -= a; d[m] += a * 0.82; });
    for (let k = 0; k < NN; k++) if (!fixed[k]) { h[k] += d[k]; fallen[k] = Math.max(0, fallen[k] + d[k] * (d[k] > 0 ? 1 : 0.6)); }
  }
}

pull(river, 55); pull(path, 70); stepped(); pull(path, 30); pull(river, 26);
flutes(14, 52, 3.3); joints(6, 26, 5); flutes(6, 23, 9.1); hold(); log('its beds and joints');
for (let r = 0; r < 3; r++) { water(0.002); rockfall(7); hold(); } log('weathered');
rockfall(8); joints(3.6, 13, 11, 60); strata(); joints(2.2, 7, 23, 120); flutes(3, 11, 21.7, 150); rockfall(3, 0.15); hold();
{ const b = [60, 120, 180, 240, 300, 360, 420, 480, 540], o = b.map(() => [0, 0]); inner((k, x, z, i, j) => { const q = b.findIndex((v) => D0[k] < v); if (q < 0 || i < 2 || j < 2 || i > N - 3 || j > N - 3) return; o[q][0]++; if (Math.hypot(h[k + 2] - h[k - 2], h[k + 2 * N] - h[k - 2 * N]) / (4 * C) < 0.45) o[q][1]++; }); log('ground gentle enough to grow on, % by distance:', o.map((v, q) => b[q] + ' m ' + Math.round((v[1] / v[0]) * 100)).join(', ')); }
if (raw) { mkdirSync(raw, { recursive: true }); const put = (n, a) => writeFileSync(raw + '/' + n, Buffer.from(a.buffer)); put('land.bin', h); put('dep.bin', fallen); writeFileSync(raw + '/meta.json', JSON.stringify({ N, C, R, PX, PZ, ways: ways.map((w) => w.map(([s, t, y]) => [...world(s, t), y])), river: Array.from({ length: NR }, (_, i) => [RIVER.X[i], RIVER.Z[i], LEVEL[i]]) })); }

// ---- written down: a height every 3 m within 540 of the summit, to the nearest 10 cm, each as how far it lies from what its three
// neighbours before it say (a sign for most of them), and the ways' and the river's lines
const G = 3, GR = 543, GN = (GR * 2) / G + 1, at = (x, z) => { const u = (x + R) / C, v = (z + R) / C, i = Math.min(N - 2, u | 0), j = Math.min(N - 2, v | 0), a = u - i, b = v - j, k = id(i, j); return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b; };
const SIGNS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "'" && c !== '\\').join(''), Q = new Int32Array(GN * GN); let text = '';
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
  const x = i * G - GR, z = j * G - GR, k = j * GN + i, a = i ? Q[k - 1] : 0, b = j ? Q[k - GN] : 0, c = i && j ? Q[k - GN - 1] : 0, say = a && b && c ? a + b - c : a || b; if (Math.hypot(x, z) > GR) { Q[k] = 0; continue; }
  Q[k] = Math.max(1, Math.round((at(x, z) + 30) * 10)); const e = Q[k] - say, u = e < 0 ? -e * 2 - 1 : e * 2; text += u < 78 ? SIGNS[u] : u < 78 + 11 * 90 ? SIGNS[78 + Math.floor((u - 78) / 90)] + SIGNS[(u - 78) % 90] : SIGNS[89] + SIGNS[Math.floor(u / 8100)] + SIGNS[Math.floor(u / 90) % 90] + SIGNS[u % 90];
}
const lines = []; for (let i = 0; i < text.length; i += 240) lines.push(`  '${text.slice(i, i + 240)}',`);
const way = (w, n) => { const p = ways[n], turns = []; const dir = (i) => Math.atan2(p[i + 1][1] - p[i][1], p[i + 1][0] - p[i][0]);
  // (a turn: where within 44 m the way swings round by more than 90°)
  const swing = p.map((_, i) => { if (i < 12 || i > p.length - 13) return 0; let a = 0; for (let k = i - 11; k < i + 11; k++) { const d = dir(k + 1) - dir(k); a += Math.atan2(Math.sin(d), Math.cos(d)); } return Math.abs(a); }); swing.forEach((v, i) => { if (v > 1.57 && v === Math.max(...swing.slice(Math.max(0, i - 9), i + 10)) && !(turns.length && i - turns.at(-1) < 9)) turns.push(i); });
  let crest = p.length - 1; if (w.crest) { let bd = 1e9; p.forEach((q, i) => { const d = Math.hypot(q[0] - w.crest[0], q[1] - w.crest[1]); if (d < bd) { bd = d; crest = i; } }); }
  return `  { name: '${w.name}', turns: [${turns}], crest: ${crest}, steps: [${w.steps}], p: [${p.map(([s, t, y]) => { const [x, z] = world(s, t); return `${(x - PX).toFixed(1)},${(z - PZ).toFixed(1)},${y.toFixed(2)}`; }).join(',')}] },`; };
writeFileSync(OUT, `// Olympos, as tools/olympos.mjs carved it (node tools/olympos.mjs writes this file: don't edit it by hand). LAND: its height every ${G} m
// within ${GR} m of the summit, row by row from the north-west (olympos.js reads it). WAYS: the ways up, [x, z, height] every 2 m or so
// from the summit; where each turns back, where the narrow last stretch begins, and its rock steps. LEVELS: the river's surface down
// the mountain, a height for each of its samples (river.js).
export const GRID = { step: ${G}, r: ${GR}, n: ${GN}, foot: -30, unit: 0.1, x: ${PX.toFixed(2)}, z: ${PZ.toFixed(2)} };
export const SIGNS = '${SIGNS}';
export const WAYS = [
${WAYS.map(way).join('\n')}
];
export const LEVELS = [${Array.from(LEVEL, (v) => +v.toFixed(2))}];
export const LAND = [
${lines.join('\n')}
].join('');
`);
log('written:', Math.round(text.length / 1024), 'KB of land');
