// What a felled tree leaves, made of the very tree that stood there (the user, 23 Dec: "the part that is on the floor… I want
// that to be reworked"): our own trees (flora-pack.js OWN) are cut through at CUT_Y, a little slanting as an axe leaves it.
// What lies under the cut is the stump, its roots and its bark the tree's own; what stands over it is the piece that falls.
// Both cuts show the wood: a rim of bark, pale sapwood and its rings, the heart dark, and splinters where the last of it
// tore. A log is made the same way (logGeo): rough round bark, knots where limbs were lopped off, and two cut ends.
// The bark is wood.js's, by where each point lies on it (aBark); a cut face is marked by aBark.x under CUT_FACE.
import * as THREE from 'three';
import { seeded } from '../util/math.js';

export const CUT_Y = 0.5, CUT_FACE = -500;   // (metres up the tree's own model)
// each kind's wood: [sapwood, a ring's dark line, heartwood], as our light shows them (paler than they are here)
const WOOD = { oak: [[0.34, 0.23, 0.125], [0.23, 0.145, 0.075], [0.17, 0.095, 0.048]], olive: [[0.4, 0.29, 0.15], [0.2, 0.115, 0.055], [0.25, 0.15, 0.07]], pine: [[0.44, 0.31, 0.16], [0.3, 0.17, 0.075], [0.31, 0.165, 0.075]], pale: [[0.46, 0.38, 0.25], [0.35, 0.27, 0.165], [0.38, 0.29, 0.17]], grey: [[0.3, 0.26, 0.2], [0.2, 0.165, 0.125], [0.17, 0.135, 0.1]] };
const KIND = { oak: 'oak', holm: 'oak', olive: 'olive', plane: 'pale', qtree: 'pale', fig: 'pale', pomegranate: 'olive', qpine: 'pine', fir: 'pine', cypress: 'pine', dead: 'grey', qdead: 'grey', titan: 'oak' };
const RINGS = [1, 0.93, 0.85, 0.81, 0.7, 0.66, 0.5, 0.46, 0.26, 0];   // (how far out each band's edge lies; every other band a thin dark ring)

class Out {
  constructor() { this.p = []; this.n = []; this.c = []; this.b = []; }
  tri(a, b, c) { for (const v of [a, b, c]) { this.p.push(...v.p); this.n.push(...v.n); this.c.push(...v.c); this.b.push(...v.b); } }
  // a face of cut wood (p, q, r in turn), one colour, facing n
  face(p, q, r, n, c, sh = 1) { for (const v of [p, q, r]) { this.p.push(...v); this.n.push(...n); this.c.push(c[0] * sh, c[1] * sh, c[2] * sh); this.b.push(CUT_FACE - 1 - v[0], v[2]); } }
  done() { const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aBark', this.b, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}
// a cut face over a loop of points: bands from its rim to its heart. up: which way it faces
function cap(out, loop, n, kind, bark, r) {
  const [sap, dark, heart] = WOOD[kind], c = [0, 0, 0]; for (const p of loop) for (let k = 0; k < 3; k++) c[k] += p[k] / loop.length;
  const at = (p, f) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f, c[2] + (p[2] - c[2]) * f];
  const e1 = [loop[0][0] - c[0], loop[0][1] - c[1], loop[0][2] - c[2]], e2 = [loop[1][0] - c[0], loop[1][1] - c[1], loop[1][2] - c[2]], w = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2], L = w > 0 ? loop : [...loop].reverse();
  const shade = L.map(() => 0.9 + 0.2 * r());
  for (let b = 0; b < RINGS.length - 1; b++) {
    const f0 = RINGS[b], f1 = RINGS[b + 1], col = b === 0 ? bark : b % 2 === 0 ? dark : b >= 5 ? heart : sap;
    for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length], a = at(p, f0), d = at(q, f0), e = at(q, f1), g = at(p, f1); out.face(a, d, e, n, col, shade[i]); if (f1 > 0) out.face(a, e, g, n, col, shade[i]); }
  }
  return c;
}
// splinters standing out of a cut along the line it broke on: from c, across x, the way n
function splinters(out, c, R, n, x, kind, r, many = 7) {
  const [sap, , heart] = WOOD[kind], z = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
  for (let i = 0; i < many; i++) {
    const t = ((i + 0.5) / many - 0.5) * 1.5 + (r() - 0.5) * 0.12, w = R * (0.07 + 0.06 * r()), h = R * (0.16 + 0.5 * r() * r()) * (1 - Math.abs(t) * 0.6), o = (r() - 0.5) * R * 0.22, lx = (r() - 0.5) * w, at = (u, v, k) => [0, 1, 2].map((j) => c[j] + x[j] * (t * R + u) + z[j] * (o + v) + n[j] * k);
    const a = at(-w, -w * 0.6, -0.02), b = at(w, -w * 0.5, -0.02), d = at(0, w * 0.8, -0.02), tip = at(lx, 0, h), col = r() < 0.4 ? heart : sap;
    for (const [p, q] of [[a, b], [b, d], [d, a]]) { const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [tip[0] - p[0], tip[1] - p[1], tip[2] - p[2]]; let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m) || 1; m = m.map((k) => k / l); out.face(p, q, tip, m, col, 0.95 + 0.25 * r()); out.face(q, p, tip, m.map((k) => -k), col, 0.95); }
  }
}
const CUTS = new Map();   // (a tree's wood → { stump, top })
export function cutTree(geo, sp, look = 0) {
  let z = CUTS.get(geo); if (z) return z;
  const r = seeded(4100 + look * 17 + sp.length * 31), a = r() * 6.283, tilt = 0.1 + 0.1 * r(), n = new THREE.Vector3(Math.cos(a) * tilt, 1, Math.sin(a) * tilt).normalize(), N = [n.x, n.y, n.z], D = n.y * CUT_Y, kind = KIND[sp] || 'oak';
  const A = geo.attributes, up = new Out(), low = new Out(), edges = [], at = (i) => ({ p: [A.position.getX(i), A.position.getY(i), A.position.getZ(i)], n: [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], c: [A.color.getX(i), A.color.getY(i), A.color.getZ(i)], b: [A.aBark.getX(i), A.aBark.getY(i)] });
  const side = (v) => v.p[0] * n.x + v.p[1] * n.y + v.p[2] * n.z - D, mix = (u, v, t) => ({ p: u.p.map((x, k) => x + (v.p[k] - x) * t), n: u.n, c: u.c.map((x, k) => x + (v.c[k] - x) * t), b: u.b.map((x, k) => x + (v.b[k] - x) * t) });
  for (let i = 0; i < A.position.count; i += 3) {
    const T = [at(i), at(i + 1), at(i + 2)], d = T.map(side), k = d.filter((x) => x > 0).length;
    if (k === 3) { up.tri(...T); continue; } if (k === 0) { low.tri(...T); continue; }
    const s = d.findIndex((x) => (x > 0) === (k === 1)), [p, q, e] = [T[s], T[(s + 1) % 3], T[(s + 2) % 3]], u = mix(p, q, d[s] / (d[s] - d[(s + 1) % 3])), v = mix(p, e, d[s] / (d[s] - d[(s + 2) % 3])), [one, two] = k === 1 ? [up, low] : [low, up];
    one.tri(p, u, v); two.tri(u, q, e); two.tri(u, e, v); edges.push([u.p, v.p, u.c]);
  }
  // (the cut's edges joined into loops: one for the trunk, and one for each stem beside it)
  const key = (p) => p.map((x) => Math.round(x * 2000)).join(), ends = new Map(); for (const e of edges) for (const p of [e[0], e[1]]) (ends.get(key(p)) || ends.set(key(p), []).get(key(p))).push(e);
  const used = new Set(), loops = [];
  for (const e of edges) { if (used.has(e)) continue; const loop = [e[0]]; let cur = e, end = e[1]; used.add(e);
    for (;;) { loop.push(end); const next = ends.get(key(end))?.find((o) => !used.has(o)); if (!next) break; used.add(next); end = key(next[0]) === key(end) ? next[1] : next[0]; cur = next; } void cur;
    if (key(loop[0]) === key(loop[loop.length - 1])) loop.pop(); if (loop.length > 3) loops.push(loop); }
  const bark = edges.length ? edges[0][2].map((x) => x * 0.8) : [0.1, 0.08, 0.06]; let R0 = 0.3;
  for (const L of loops) {
    const c = cap(low, L, N, kind, bark, r), R = L.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[2] - c[2]), 0) / L.length, x = new THREE.Vector3(Math.cos(a + 1.3), 0, Math.sin(a + 1.3)).addScaledVector(n, -(Math.cos(a + 1.3) * n.x + Math.sin(a + 1.3) * n.z)).normalize(), X = [x.x, x.y, x.z], M = N.map((k) => -k);
    cap(up, L, M, kind, bark, r); R0 = Math.max(R0, R); if (R > 0.09) { splinters(low, c, R, N, X, kind, r); splinters(up, c, R, M, X, kind, r, 5); }
  }
  z = { stump: low.done(), top: up.done(), r: R0 }; CUTS.set(geo, z); return z;
}
// A log lying along x, L long and R through its middle to its bark, of kind sp's bark (tone, and which: bk) and wood
export function logGeo(L, R, sp, tone, bk, dice) {
  const r = seeded(7000 + Math.floor(dice * 9973)), out = new Out(), m = 11, n = Math.max(4, Math.round(L / 0.75)), P = [], kind = KIND[sp] || 'oak', flute = 2 + Math.floor(r() * 3), ph = r() * 6.283;
  const slant = [[(r() - 0.5) * 0.5, (r() - 0.5) * 0.5], [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5]];
  for (let i = 0; i <= n; i++) { const t = i / n, ring = []; for (let k = 0; k < m; k++) { const a = k / m * 6.2832 + (i % 2) * 0.28, q = R * (1.05 - 0.1 * t) * (1 + 0.05 * Math.sin(a * flute + ph + t * 1.5) + (r() - 0.5) * 0.09), y = Math.cos(a) * q, z = Math.sin(a) * q, s = i === 0 ? slant[0] : i === n ? slant[1] : null; ring.push({ p: [(t - 0.5) * L + (s ? s[0] * y + s[1] * z : (r() - 0.5) * 0.12), y, z], a, q }); } P.push(ring); }
  const V = (v, a) => ({ p: v.p, n: [0, 0, 0], c: tone.map((k) => k * (0.86 + 0.2 * (0.5 + 0.5 * v.p[1] / R))), b: [a * R + 20, v.p[0] + L + 20 + bk * 1000] });
  const flat = (a, b, c) => { const u = new THREE.Vector3().subVectors(new THREE.Vector3(...b.p), new THREE.Vector3(...a.p)), w = new THREE.Vector3().subVectors(new THREE.Vector3(...c.p), new THREE.Vector3(...a.p)); u.cross(w).normalize(); a = { ...a, n: [u.x, u.y, u.z] }; b = { ...b, n: a.n }; c = { ...c, n: a.n }; out.tri(a, b, c); };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m, w = k1 ? 0 : 6.2832, a = P[i][k], b = P[i + 1][k], c = P[i + 1][k1], d = P[i][k1], A = V(a, a.a), B = V(b, b.a), C = V(c, c.a + w), E = V(d, d.a + w); if (i % 2) { flat(A, E, B); flat(E, C, B); } else { flat(A, E, C); flat(A, C, B); } }
  const bark = tone.map((k) => k * 0.8);
  for (const [ring, s] of [[P[0], -1], [P[n], 1]]) { const e = slant[s < 0 ? 0 : 1], l = Math.hypot(1, e[0], e[1]), N = [s / l, -s * e[0] / l, -s * e[1] / l], lp = ring.map((v) => v.p), c = cap(out, lp, N, kind, bark, r); if (s < 0) splinters(out, c, R * 0.9, N, new THREE.Vector3(0, 1, 0).addScaledVector(new THREE.Vector3(...N), -N[1]).normalize().toArray(), kind, r, 5); }
  // (the stubs of the limbs lopped off it)
  for (let q = 0, many = 1 + Math.floor(L / 2.2); q < many; q++) {
    const x = (-0.4 + 0.8 * (q + r()) / many) * L, a = r() * 6.283, h = R * 0.3 + 0.06, w = R * (0.2 + 0.16 * r()), N = new THREE.Vector3(0.35, Math.cos(a), Math.sin(a)).normalize(), X = new THREE.Vector3(1, 0, 0).addScaledVector(N, -N.x).normalize(), Y = new THREE.Vector3().crossVectors(N, X), at = (k, up, f) => { const b = k / 6 * 6.2832; return new THREE.Vector3(x, Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8).addScaledVector(X, Math.cos(b) * w * f).addScaledVector(Y, Math.sin(b) * w * f).addScaledVector(N, up).toArray(); };
    const lo = [], hi = []; for (let k = 0; k < 6; k++) { lo.push(at(k, 0, 1.35)); hi.push(at(k, R * 0.2 + h, 0.9)); }
    for (let k = 0; k < 6; k++) { const k1 = (k + 1) % 6, W = (p, i) => ({ p, n: [0, 0, 0], c: tone.map((v) => v * 0.85), b: [i * w + 60, p[1] * 0.5 + 60 + bk * 1000] }), A = W(lo[k], k), B = W(lo[k1], k + 1), C = W(hi[k1], k + 1), E = W(hi[k], k); flat(A, B, C); flat(A, C, E); }
    cap(out, hi, N.toArray(), kind, bark, r);
  }
  return out.done();
}
