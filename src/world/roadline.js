// A road's line over the land, for the places that stand far out (the Dead Lands' road, dead-form.js, and the way up to
// the Chimera's lair, lair-form.js): a smooth curve through a few points, its height the land's own along it, evened out
// and never steeper than its grade. Pure (no three.js): the workers share it.
import { clamp } from '../util/math.js';

const RG = 24, catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// pts [x, z, y]; s: metres from its foot; gap: the index of its highest point; head: of its last
export const roadLine = () => ({ pts: [], s: [], grid: new Map(), len: 0, head: 0, gap: 0, box: [0, 0, 0, 0] });
export function layLine(R, V, land, grade) {
  const P = []; let carry = 0;
  for (let i = 0; i < V.length - 1; i++) {
    const a = V[Math.max(0, i - 1)], b = V[i], c = V[i + 1], d = V[Math.min(V.length - 1, i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]);
    for (; carry < L; carry += 3) P.push([catmull(a[0], b[0], c[0], d[0], carry / L), catmull(a[1], b[1], c[1], d[1], carry / L), 0]); carry -= L;
  }
  const n = P.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  let y = P.map(([x, z]) => land(x, z)); const y0 = y[0], y1 = y[n - 1];
  for (let k = 0; k < 14; k++) y = y.map((v, i) => (i === 0 ? y0 : i === n - 1 ? y1 : (y[i - 1] + v * 2 + y[i + 1]) / 4));
  const lo = [...y], hi = [...y]; for (let i = 1; i < n; i++) { const g = (s[i] - s[i - 1]) * grade; lo[i] = Math.min(lo[i], lo[i - 1] + g); hi[i] = Math.max(hi[i], hi[i - 1] - g); }
  for (let i = n - 2; i >= 0; i--) { const g = (s[i + 1] - s[i]) * grade; lo[i] = Math.min(lo[i], lo[i + 1] + g); hi[i] = Math.max(hi[i], hi[i + 1] - g); }
  let top = 0; for (let i = 0; i < n; i++) { P[i][2] = (lo[i] + hi[i]) / 2; if (P[i][2] > P[top][2]) top = i; }
  R.pts = P; R.s = s; R.len = s[n - 1]; R.gap = top; R.head = n - 1; R.grid.clear();
  for (let i = 0; i < n - 1; i++) for (let a = Math.floor((P[i][0] - RG) / RG); a <= Math.floor((P[i][0] + RG) / RG); a++) for (let b = Math.floor((P[i][1] - RG) / RG); b <= Math.floor((P[i][1] + RG) / RG); b++) { const k = a * 4096 + b; (R.grid.get(k) || R.grid.set(k, []).get(k)).push(i); }
  R.box = [Math.min(...P.map((p) => p[0])) - RG, Math.max(...P.map((p) => p[0])) + RG, Math.min(...P.map((p) => p[1])) - RG, Math.max(...P.map((p) => p[1])) + RG];
}
// the nearest of the road to (x, z), written into o: d metres from its middle line, y its height there, s how far along,
// side which side of it; null beyond reach
export function nearLine(R, x, z, o) {
  const b = R.box; if (!R.len || x < b[0] || x > b[1] || z < b[2] || z > b[3]) return null;
  const L = R.grid.get(Math.floor(x / RG) * 4096 + Math.floor(z / RG)); if (!L) return null;
  let best = 1e9; for (const i of L) { const p = R.pts[i], q = R.pts[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], t = clamp(((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez), 0, 1), ox = x - p[0] - ex * t, oz = z - p[1] - ez * t, d = ox * ox + oz * oz;
    if (d < best) { best = d; o.y = p[2] + (q[2] - p[2]) * t; o.s = R.s[i] + (R.s[i + 1] - R.s[i]) * t; o.side = ex * oz - ez * ox > 0 ? 1 : -1; } }
  o.d = Math.sqrt(best); return o;
}
