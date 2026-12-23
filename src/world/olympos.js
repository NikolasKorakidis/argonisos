// Olympos, the mountain itself (24 Dec: "rework Olympus in general, the whole structure of the mountain and the pathways up
// there… more realistic, more beautiful, more striking, maybe even more taller, with like a couple of high places"). Its shape is
// carved once, by tools/olympos.mjs (how, and after what, is told there), and kept in olympos-land.js as a height every 3 m; here
// it is unpacked and read. Pure, like gen.js, which lays the mountain into the land and the ways up into the mountain: the workers
// read it too, and a height off it costs less than one worked out of noise. Nothing here is in the world's own place: x and z are
// measured from the summit.
import { GRID, SIGNS, LAND } from './olympos-land.js';

const { step: S, r: R, n: N } = GRID;
const H = unpack();
// (each height as how far it lies from what the three before it say, a sign or two or four for it: the tool's last lines)
function unpack() {
  const h = new Float32Array(N * N), q = new Int32Array(N * N), of = new Uint8Array(128); for (let i = 0; i < SIGNS.length; i++) of[SIGNS.charCodeAt(i)] = i;
  const next = () => of[LAND.charCodeAt(p++)]; let p = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * S - R, z = j * S - R, k = j * N + i; if (Math.hypot(x, z) > R) continue;
    const a = i ? q[k - 1] : 0, b = j ? q[k - N] : 0, c = i && j ? q[k - N - 1] : 0, say = a && b && c ? a + b - c : a || b;
    let u = next(); if (u === 89) { u = next() * 8100; u += next() * 90; u += next(); } else if (u >= 78) u = 78 + (u - 78) * 90 + next();
    q[k] = say + (u & 1 ? -(u + 1) / 2 : u / 2); h[k] = q[k] * GRID.unit + GRID.foot;
  }
  return h;
}
// Its height dx, dz from the summit (good to within R - 9 of it), smooth through the grid's own heights (Catmull-Rom); LIE.g is
// then how steep it stands there, rise over run
export const LIE = { g: 0 };
export function massif(dx, dz) {
  const u = (dx + R) / S, v = (dz + R) / S, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = (j - 1) * N + i - 1;
  const a0 = ((2 - a) * a - 1) * a * 0.5, a1 = ((3 * a - 5) * a * a + 2) * 0.5, a2 = ((4 - 3 * a) * a + 1) * a * 0.5, a3 = (a - 1) * a * a * 0.5;
  const b0 = ((2 - b) * b - 1) * b * 0.5, b1 = ((3 * b - 5) * b * b + 2) * 0.5, b2 = ((4 - 3 * b) * b + 1) * b * 0.5, b3 = (b - 1) * b * b * 0.5;
  const m = k + N, n = m + N, o = n + N, p11 = H[m + 1], p21 = H[m + 2], p12 = H[n + 1], p22 = H[n + 2];
  const gx = (p21 - p11) * (1 - b) + (p22 - p12) * b, gz = (p12 - p11) * (1 - a) + (p22 - p21) * a; LIE.g = Math.sqrt(gx * gx + gz * gz) / S;
  return b0 * (a0 * H[k] + a1 * H[k + 1] + a2 * H[k + 2] + a3 * H[k + 3]) + b1 * (a0 * H[m] + a1 * p11 + a2 * p21 + a3 * H[m + 3])
    + b2 * (a0 * H[n] + a1 * p12 + a2 * p22 + a3 * H[n + 3]) + b3 * (a0 * H[o] + a1 * H[o + 1] + a2 * H[o + 2] + a3 * H[o + 3]);
}
