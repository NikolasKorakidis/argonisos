// The painted surfaces (the user, 21 Dec: "for elements like the temple… and still the rocks the textures look really
// ugly… make a proper surface with textures that looks good"). A texel's tone used to be a throw of the dice, over blots of
// three tones: near by, a boulder was static on a screen and the temple's marble camouflage, for there was nothing in it to
// recognise. What Valheim's surfaces have, however few their texels, is a drawing: so each kind of stone has one here, a
// tile painted at start-up as a texture artist would at this size, in a few tones, as shapes and not as noise:
//   rock     chiselled: broken faces a hand to a stride across, wider than they are tall as beds of stone split, each lit
//            by which way it leans, a dark line where one stands over the next and a pale lip where its upper edge catches
//            the light;
//   marble   polished and old: broad clouds, soft veins that run on through it, rain's streaks down it;
//   plaster  a wall limewashed by hand: broad strokes, a few places worn through;
//   earth    trodden ground: clods and pebbles, each lit on one side, in patches with smooth ground between;
//   bark     ridges up the trunk, bending and running together, each round: lit on one side, in shade on the other;
//   wood     grain running up the tile: broad bands, thin dark lines that wander, a knot here and there.
// Pure (no three.js), so a tool can draw them to a file. Each texel, in floats: r its tone (1 the surface's own colour), g where moss, lichen or dirt would gather (the hollows and ledges), b its hue (0.5 none, more warmer, less cooler),
// a its height, for the relief. The mean tone of a tile is 1, so a wall keeps its colour at any distance; the mipmaps are
// each four texels' mean, which is what a texel grown with distance takes (render/pixel.js pxPaint).
import { hash21, tileNoise, seeded, clamp, smooth } from '../util/math.js';

export const PAINT_N = 256, PAINTS = ['rock', 'marble', 'plaster', 'earth', 'bark', 'wood'];
const N = PAINT_N, wrap = (v) => ((v % N) + N) % N;

// broken faces: over cells cx by cy to the tile, each a plane leaning its own way about its own middle; what shows at a
// place is the highest of those near it, so they meet in straight, hard edges as split stone does. Gives, per texel, the
// height, the lean (x, y) of the face on top, and how near the next face is (0 on the edge between them)
function faces(cx, cy, lean, r, warp, wk) {
  const P = Array.from({ length: cx * cy }, () => { const a = r() * 6.283, k = lean * (0.35 + 0.65 * r()); return [r() * 0.8 + 0.1, r() * 0.8 + 0.1, Math.cos(a) * k, Math.sin(a) * k, r()]; });
  const H = new Float32Array(N * N), X = new Float32Array(N * N), Y = new Float32Array(N * N), E = new Float32Array(N * N), I = new Uint16Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, u = x / N * cx + (warp[k] - 0.5) * wk, v = y / N * cy + (warp[wrap(y + 97) * N + wrap(x + 41)] - 0.5) * wk, ci = Math.floor(u), cj = Math.floor(v);
    let h1 = -9, h2 = -9, b = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const id = (((cj + dj) % cy) + cy) % cy * cx + (((ci + di) % cx) + cx) % cx, p = P[id], dx = u - (ci + di + p[0]), dy = v - (cj + dj + p[1]), h = p[4] * 0.35 + p[2] * dx + p[3] * dy - 0.85 * (dx * dx + dy * dy);
      if (h > h1) { h2 = h1; h1 = h; b = id; } else if (h > h2) h2 = h;
    }
    H[k] = h1; X[k] = P[b][2]; Y[k] = P[b][3]; E[k] = h1 - h2; I[k] = b;
  }
  return { H, X, Y, E, I, P };
}
// a line that wanders across the tile, from (x, y) towards a, n texels long, straying by w; f(texel, how far along) for each
function line(r, x, y, a, n, w, f) { let b = a; for (let i = 0; i < n; i++) { b += (r() - 0.5) * w; b += (a - b) * 0.12; x += Math.cos(b); y += Math.sin(b); f(wrap(Math.round(y)) * N + wrap(Math.round(x)), i / n, wrap(Math.round(x)), wrap(Math.round(y))); } }

const DRAW = {
  rock(r, T, M, C, H) {
    const w = tileNoise(N, 6, 3, (x, z) => hash21(x + 3, z + 11)), broad = tileNoise(N, 3, 3, (x, z) => hash21(x + 23, z + 5));
    const A = faces(5, 8, 1.5, r, w, 0.9), B = faces(13, 22, 1.3, r, w, 1.1);   // (faces about 1.6 m by 1 and, on them, broken ones 0.6 by 0.35, at 32 texels to the metre)
    // (where two faces meet: a crevice under some, a pale lip on others, and most only a change of the light; ringed all
    // round, each face was a cobble in a wall)
    const pair = (F, k, o) => hash21(Math.min(F.I[k], F.I[o]) + 0.5, Math.max(F.I[k], F.I[o]) + 3.7);
    for (let k = 0; k < N * N; k++) {
      const x = k % N, y = (k / N) | 0, up = wrap(y + 1) * N + x, up2 = wrap(y + 2) * N + x, dn = wrap(y - 1) * N + x, lf = y * N + wrap(x - 1);
      // (lit from above and a little to the left: a face leaning up is pale, one leaning down is dark; each darkens a little towards its foot)
      const rough = smooth(0.22, 0.42, broad[k]), a = A.P[A.I[k]], c = B.P[B.I[k]];   // (the broken faces lie in stretches, with plain ones between for the eye to rest on)
      let t = 1 - A.Y[k] * 0.24 + A.X[k] * 0.1 + (a[4] - 0.5) * 0.14 + rough * (-B.Y[k] * 0.2 + B.X[k] * 0.08 + (c[4] - 0.5) * 0.1) + (broad[k] - 0.5) * 0.24;
      if (A.I[k] !== A.I[up]) { const q = pair(A, k, up); t += q > 0.45 ? -0.2 : 0.07; } else if (A.I[k] !== A.I[up2] && pair(A, k, up2) > 0.45) t -= 0.1;   // (the crevice lies under the face above; a softer shadow a texel lower)
      if (A.I[k] !== A.I[dn]) { if (pair(A, k, dn) > 0.45) t += 0.12; } else if (A.I[k] !== A.I[lf] && pair(A, k, lf) > 0.7) t -= 0.1;
      if (rough > 0.4 && B.I[k] !== B.I[up] && pair(B, k, up) > 0.72) t -= 0.12; else if (rough > 0.4 && B.I[k] !== B.I[dn] && pair(B, k, dn) > 0.72) t += 0.07;
      T[k] = t; H[k] = A.H[k] * 0.6 + rough * B.H[k] * 0.22; M[k] = clamp(0.5 + (0.12 - A.E[k]) * 1.4 + (w[k] - 0.5) * 0.8 - A.Y[k] * 0.12, 0, 1); C[k] = (broad[k] - 0.5) * 0.7 + (a[4] - 0.5) * 0.35;
    }
    // (no cracks run across it any more, and the crevices are a shade and not a line: the user, 23 Dec, "I see the lines
    // that they're trying to be realistic to connect, and they're very ugly". The stone's own faces say how it breaks)
  },
  marble(r, T, M, C, H) {
    const w = tileNoise(N, 5, 3, (x, z) => hash21(x + 61, z + 7)), cloud = tileNoise(N, 3, 2, (x, z) => hash21(x + 17, z + 71)), run = tileNoise(N, 32, 1, (x) => hash21(x + 5, 9));
    for (let k = 0; k < N * N; k++) { const x = k % N; T[k] = 1 + (cloud[k] - 0.5) * 0.2 - smooth(0.62, 0.9, run[x]) * 0.07 * smooth(0.4, 0.7, w[k]); C[k] = (cloud[k] - 0.5) * 0.5; H[k] = 0.5 + (cloud[k] - 0.5) * 0.1; M[k] = w[k]; }
    // (the veins: smoke in the stone, soft and as wide as a hand, running on all one way, thinning out and coming back, a
    // second finer set across them here and there. Drawn as threads they were cracks in dashes on every step, that nearly
    // met and didn't: the user, 23 Dec, of such lines, "very ugly")
    const far = tileNoise(N, 4, 3, (x, z) => hash21(x + 91, z + 33)), thin = tileNoise(N, 3, 2, (x, z) => hash21(x + 41, z + 19)), band = (q, w0) => { const d = Math.abs(q - Math.round(q)) / w0; return Math.exp(-d * d); };
    for (let k = 0; k < N * N; k++) { const x = (k % N) / N, y = ((k / N) | 0) / N, k1 = smooth(0.32, 0.62, thin[k]), k2 = smooth(0.55, 0.75, 1 - thin[k]);
      const v = band(x * 2 + y * 3 + far[k] * 1.7, 0.1) * 0.1 * k1 + band(x * 2 + y * 3 + far[k] * 1.7, 0.028) * 0.07 * k1 + band(x * 3 - y * 2 + far[k] * 1.3 + w[k] * 0.3, 0.035) * 0.07 * k2; T[k] -= v; C[k] -= v * 3; }
  },
  plaster(r, T, M, C, H) {
    const w = tileNoise(N, 6, 3, (x, z) => hash21(x + 31, z + 47)), cloud = tileNoise(N, 3, 2, (x, z) => hash21(x + 9, z + 83));
    for (let k = 0; k < N * N; k++) { T[k] = 1 + (cloud[k] - 0.5) * 0.16; C[k] = (w[k] - 0.5) * 0.4; H[k] = 0.5; M[k] = w[k]; }
    for (let i = 0; i < 120; i++) { const x = r() * N, y = r() * N, L = 14 + r() * 30, a = (r() - 0.5) * 0.5, d = (r() - 0.5) * 0.09, h = 2 + r() * 4;   // (the brush's strokes, each a shade lighter or darker)
      for (let q = 0; q < h; q++) for (let p = 0; p < L; p++) T[wrap(Math.round(y + q + p * a)) * N + wrap(Math.round(x + p))] += d; }
    for (let i = 0; i < 14; i++) chip(r, T, H, 1.5 + r() * 3.5, 0.2);
  },
  earth(r, T, M, C, H) {
    const w = tileNoise(N, 5, 3, (x, z) => hash21(x + 13, z + 57)), broad = tileNoise(N, 3, 2, (x, z) => hash21(x + 77, z + 21));
    for (let k = 0; k < N * N; k++) { T[k] = 1 + (broad[k] - 0.5) * 0.22 + (w[k] > 0.58 ? -0.07 : w[k] < 0.4 ? 0.06 : 0); C[k] = (broad[k] - 0.5) * 0.6; H[k] = 0.5 + (w[k] - 0.5) * 0.3; M[k] = w[k]; }
    for (let i = 0; i < 420; i++) { const x = r() * N, y = r() * N, k = wrap(Math.round(y)) * N + wrap(Math.round(x)); if (w[k] < 0.47) continue; clod(r, T, H, x, y, 1.5 + r() * r() * 4, 0.14 + r() * 0.12); }   // (the clods lie in patches)
  },
  bark(r, T, M, C, H) {
    // (ridges running up it, each a hand across or so, bending as they go, running into one another and parting; round, so
    // pale on their lit side and going down into shade on the other, with fibres along them and here and there a break across.
    // Before, plates outlined in black, which read as a net of cracks thrown over the trunk: the user, 23 Dec)
    const w = tileNoise(N, 8, 3, (x, z) => hash21(x + 43, z + 19)), broad = tileNoise(N, 3, 2, (x, z) => hash21(x + 7, z + 67)), bend = tileNoise(N, 5, 2, (x, z) => hash21(x + 71, z + 29)), long = tileNoise(N, 4, 2, (x, z) => hash21(x + 97, z + 3)), G = 30, W = N / G;
    const at = (x, y) => { const k = wrap(y) * N + wrap(x); return (x + (bend[k] - 0.5) * 22 + (w[k] - 0.5) * 7) / W; };
    for (let k = 0; k < N * N; k++) {
      const x = k % N, y = (k / N) | 0, u = at(x, y), c = Math.floor(u), f = u - c, id = ((c % G) + G) % G, cut = 26 + Math.floor(hash21(id, 5) * 30), j = Math.floor((y + hash21(id, 11) * N) / (N / Math.round(N / cut))), v = hash21(id + 0.3, (j % Math.round(N / cut)) + 0.7);
      const deep = 0.55 + 0.9 * smooth(0.35, 0.65, long[k]), end = (y + hash21(id, 11) * N) % (N / Math.round(N / cut)), round = Math.sin(Math.min(1, f * 1.15) * 3.14);   // (deep: how furrowed it is just here)
      let t = 0.9 + 0.17 * round + (0.5 - f) * 0.2 * deep - (f > 0.84 ? 0.2 : f > 0.7 ? 0.09 : 0) * deep + (v - 0.5) * 0.15 + (broad[k] - 0.5) * 0.18;
      t += (hash21(x + 0.5, Math.floor((y + hash21(x, 9) * 13) / 13)) - 0.5) * 0.09; if (end < 1.5 && f < 0.8 && v > 0.4) t -= 0.1 * deep;
      T[k] = t; H[k] = round * 0.8 * deep + v * 0.15; M[k] = clamp(0.75 - round * 0.5 + (w[k] - 0.5) * 0.6, 0, 1); C[k] = (broad[k] - 0.5) * 0.5 + (v - 0.5) * 0.4;
    }
  },
  wood(r, T, M, C, H) {
    const w = tileNoise(N, 3, 2, (x, z) => hash21(x + 29, z + 3)), broad = tileNoise(N, 4, 2, (x, z) => hash21(x + 51, z + 37)), band = tileNoise(N, 32, 2, (x) => hash21(x + 11, 5));
    for (let k = 0; k < N * N; k++) { const x = k % N; T[k] = 1 + (band[wrap(Math.round(x + (w[k] - 0.5) * 22))] - 0.5) * 0.34 + (broad[k] - 0.5) * 0.12; C[k] = (broad[k] - 0.5) * 0.4; H[k] = 0.5; M[k] = w[k]; }
    for (let i = 0; i < 95; i++) line(r, r() * N, r() * N, 1.57, 30 + r() * 80, 0.22, (k, f) => { const d = 0.26 * Math.sin(Math.min(1, f * 1.1) * 3.14); T[k] -= d; H[k] -= d; });
    for (let i = 0; i < 9; i++) { const x = r() * N, y = r() * N, s = 1.6 + r() * 1.6;   // (a knot, the grain going round it)
      for (let j = -9; j <= 9; j++) for (let q = -5; q <= 5; q++) { const d = Math.hypot(q, j / 1.8), k = wrap(Math.round(y) + j) * N + wrap(Math.round(x) + q); if (d < s * 0.6) T[k] = 0.62; else if (d < s) T[k] = 0.84; else if (d < s + 1) T[k] = 1.12; else if (d < s + 2) T[k] -= 0.1; } }
  },
};
// a chip out of a flat face: its upper edge in shade, its floor a little dark, its lower edge catching the light
function chip(r, T, H, s, d) { const x = r() * N, y = r() * N, e = 0.6 + r() * 0.7, R = Math.ceil(s * 1.4);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot(i / e, j) + Math.sin(i * 2.1 + j * 1.3 + x) * 0.35; if (q > s) continue; const k = wrap(Math.round(y) + j) * N + wrap(Math.round(x) + i), rim = q > s - 1.1; T[k] += rim ? (j > 0 ? -d : j < 0 ? d * 0.5 : 0) : -d * 0.35; H[k] -= 0.15; } }
// a clod or a pebble standing on the ground: pale on its lit side, dark under it
function clod(r, T, H, x, y, s, d) { const e = 0.8 + r() * 0.7, R = Math.ceil(s * 1.6);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot(i / e, j), k = wrap(Math.round(y) + j) * N + wrap(Math.round(x) + i); if (q <= s) { T[k] = 1 + (j - i * 0.4) / s * d + d * 0.2; H[k] = 0.6 + 0.3 * (1 - q / s); } else if (q <= s + 1 && j < 0) T[k] -= d * 1.1; } }

// The lot, one after another, N by N by 4 each: each tile's tones brought to a mean of 1 and into steps (a few tones, each
// in one piece, are what make it a drawing; a smooth ramp of them reads as a blurred photograph)
const STEP = { rock: 0.07, marble: 0.035, plaster: 0.03, earth: 0.05, bark: 0.06, wood: 0.05 };
export function paintTiles() {
  const out = new Float32Array(N * N * 4 * PAINTS.length);
  PAINTS.forEach((name, i) => {
    const [T, M, C, H] = Array.from({ length: 4 }, () => new Float32Array(N * N)), s = STEP[name]; DRAW[name](seeded(9100 + i * 37), T, M, C, H);
    let m = 0; for (let k = 0; k < N * N; k++) m += T[k] = clamp(T[k], 0.4, 1.6); m /= N * N; let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
    for (let k = 0; k < N * N; k++) out.set([Math.round(T[k] / m / s) * s, clamp(M[k], 0, 1), clamp(0.5 + C[k] * 0.5, 0, 1), (H[k] - lo) / Math.max(hi - lo, 1e-6)], (i * N * N + k) * 4);
  });
  return out;
}
