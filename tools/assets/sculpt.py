# Sculpting by script, in Blender: a form built up as a sculptor builds one, from masses (ellipsoids, tapered limbs) melted
# into each other, hollows cut out of them and a grain worked into the surface, all as one field of distances on a grid
# (numpy), then skinned (OpenVDB), thinned to the triangles asked for, and painted at its corners: by where they are, how
# deep in a fold, how open to the sky. tools/assets/chimera4.py is made with it.
import bpy, bmesh, math, random
import numpy as np
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

F = np.float32
def hexc(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)   # (sRGB to light)
def mix(a, b, k): return a + (b - a) * k
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def _h(x, y, z): n = (x * 73856093 ^ y * 19349663 ^ z * 83492791) & 0x7fffffff; n = ((n >> 13) ^ n) & 0x7fffffff; return ((n * (n * n * 15731 % 2147483647 + 789221) + 1376312589) & 0x7fffffff) / 2147483647.0
def noise(x, y, z):
    xi, yi, zi = (np.floor(v).astype(np.int64) for v in (x, y, z)); u, v, w = x - xi, y - yi, z - zi; u, v, w = (t * t * (3 - 2 * t) for t in (u, v, w)); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + _h(xi + a, yi + b, zi + c) * (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
    return o
def cells(x, y, seed=0):   # (the pebbled skin of a reptile's head: how far from the seam between two scales, 0 at the seam; and a number of the scale's own)
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); d1 = np.full(x.shape, 9.0); d2 = d1.copy(); idn = np.zeros(x.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            h1, h2 = _h(xi + a, yi + b, np.int64(seed)), _h(xi + a, yi + b, np.int64(seed + 7)); d = np.hypot(xi + a + 0.2 + 0.6 * h1 - x, yi + b + 0.2 + 0.6 * h2 - y); n = d < d1
            d2 = np.where(n, d1, np.minimum(d2, d)); idn = np.where(n, h1, idn); d1 = np.where(n, d, d1)
    return d2 - d1, idn

class Form:
    # lo, hi: its box; vox: the grid's step. Worked on the half with x > 0 and mirrored
    def __init__(s, lo, hi, vox):
        s.v = vox; s.lo = np.array(lo, float); s.lo[0] = vox / 2; n = [int((hi[i] - s.lo[i]) / vox) + 1 for i in range(3)]
        s.x, s.y, s.z = (a.astype(F) for a in np.meshgrid(*[s.lo[i] + np.arange(n[i]) * vox for i in range(3)], indexing='ij')); s.d = np.full(s.x.shape, 99.0, F)
    def ball(s, c, r):
        r = (r, r, r) if np.isscalar(r) else r; a, b, e = (s.x - c[0]) / r[0], (s.y - c[1]) / r[1], (s.z - c[2]) / r[2]; k0 = np.sqrt(a * a + b * b + e * e) + 1e-6; k1 = np.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (e / r[2]) ** 2) + 1e-6; return k0 * (k0 - 1) / k1
    def limb(s, a, b, ra, rb, flat=(1, 1, 1)):   # (from a to b, ra thick narrowing to rb; flat: squeezed along an axis)
        a, b = np.array(a, float), np.array(b, float); q = b - a; f = flat; p = (s.x - a[0], s.y - a[1], s.z - a[2]); t = np.clip((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (q @ q), 0, 1)
        return np.sqrt(((p[0] - q[0] * t) / f[0]) ** 2 + ((p[1] - q[1] * t) / f[1]) ** 2 + ((p[2] - q[2] * t) / f[2]) ** 2) - (ra + (rb - ra) * t)
    def chain(s, P, R, **k):
        d = None
        for a, b, ra, rb in zip(P, P[1:], R, R[1:]): e = s.limb(a, b, ra, rb, **k); d = e if d is None else np.minimum(d, e)
        return d
    def add(s, d, k=2.0): h = np.clip(0.5 + 0.5 * (s.d - d) / k, 0, 1); s.d = (s.d * (1 - h) + d * h - k * h * (1 - h)).astype(F); return s
    def cut(s, d, k=1.0): h = np.clip(0.5 - 0.5 * (s.d + d) / k, 0, 1); s.d = (s.d * (1 - h) - d * h + k * h * (1 - h)).astype(F); return s
    def keep(s, d, k=0.6): return s.cut(-d, k)
    def push(s, a): s.d = (s.d - a).astype(F); return s   # (out by a, where a is a field: folds, ribs, a grain)
    # its skin, thinned to about tris triangles: (corners, triangles)
    def skin(s, tris):
        full = np.concatenate([s.d[::-1], s.d], axis=0); g = vdb.FloatGrid(background=9.0); g.copyFromArray(np.clip(full, -9, 9).astype(np.float64)); P, T, Qd = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
        P = np.array(P) * s.v; P[:, 0] += -s.lo[0] - (s.d.shape[0] - 1) * s.v; P[:, 1] += s.lo[1]; P[:, 2] += s.lo[2]
        m = bpy.data.meshes.new('form'); m.from_pydata(P.tolist(), [], [list(map(int, q)) for q in Qd] + [list(map(int, t)) for t in T]); o = bpy.data.objects.new('form', m); bpy.context.scene.collection.objects.link(o)
        bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); n = len(bm.faces); bm.to_mesh(m); bm.free()
        # (the biggest piece only: a sliver cut free by a hollow is not wanted)
        if n > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n; d.use_symmetry = False
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); V = np.array([v.co[:] for v in e.vertices]); Tr = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); return V, Tr

# What the pieces are gathered in: corners with their colour, weights and what they are made of
class Beast:
    def __init__(s): s.V, s.T, s.C, s.W, s.M, s.n = [], [], [], [], [], 0
    # V corners, T triangles, col (n x 3) or one colour, w: {bone: share or array}, mat: the material's number
    def put(s, V, T, col, w, mat=0):
        V = np.asarray(V, float); T = np.asarray(T, int); n = len(V); C = np.broadcast_to(np.asarray(col, float), (n, 3)).copy(); s.V.append(V); s.T.append(T + s.n); s.C.append(C); s.W.append({b: np.broadcast_to(np.asarray(x, float), (n,)).copy() for b, x in w.items()}); s.M.append(np.full(len(T), mat)); s.n += n
    def done(s):
        s.P, s.F, s.K, s.mat = np.concatenate(s.V), np.concatenate(s.T), np.concatenate(s.C), np.concatenate(s.M); return s
# How open to the sky each corner is, 0 to 1 (rays out over its half of the sky, reach units long), by its own normal
def openness(P, T, reach=26, rays=28):
    t = BVHTree.FromPolygons([Vector(p) for p in P], T.tolist()); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, T[:, i], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; i = np.arange(rays) + 0.5; ph, th = np.arccos(1 - 2 * i / rays), math.pi * (1 + 5 ** 0.5) * i; D = [Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b))) for a, b in zip(th, ph)]; out = np.ones(len(P))
    for k, (p, n) in enumerate(zip(P, N)):
        nv = Vector(n); q = Vector(p) + nv * 0.25; hit = tot = 0.0
        for d in D:
            c = d.dot(nv)
            if c <= 0.05: continue
            tot += c; h = t.ray_cast(q, d, reach)
            if h[0]: hit += c * (1 - h[3] / reach) ** 0.7
        out[k] = 1 - hit / max(tot, 1e-6)
    return out, N
