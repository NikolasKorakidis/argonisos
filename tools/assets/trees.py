# The island's trees, carved anew (the user, 23 Dec: "I really like the rocks and the boulders now… in the same way, I would
# like to improve the structure of the trees and how they look"). The pack's were one bent trunk each, squeezed to several
# sizes, under a single dark mass of leaves. These are grown: a trunk with its flutes and the roots it stands on, limbs that
# fork out of it as one piece of wood (the lot is fused as voxels, so no line shows where one goes into another), and the
# leaves in clumps at the limbs' ends with sky between them, each clump round and lit as a whole, dark underneath and within.
# Every kind is its own tree: the olive's hollow twisted bole and silver crown, the oak's wide arms, the plane's flaking pale
# bark, the black pine's bare red trunk under flat clouds of needles, the fir's tiers of drooping boughs, the cypress a dark
# flame. Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/trees.py -- assets/models/pack [preview folder]
# (ONLY=cv_oak0,cv_fir1 does just those; LEAVES=1 only the leaves' pictures.) Writes cv_<kind><n>.glb with its lighter
# versions _mid and _far (world/flora-pack.js), and the leaves' pictures tex/cv-<leaf>.webp (needs magick on the path).
# A model is in metres as it stands in the game at scale 1, its foot at 0. Its wood's UVs say where a point lies on the
# bark, in metres round the limb and along it (world/wood.js draws the bark by them: no seam where two pictures meet).
import bpy, bmesh, sys, os, math, random, subprocess
import numpy as np
from mathutils import Vector, Matrix, noise, Quaternion
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stonework import mod, only

args = sys.argv[sys.argv.index('--') + 1:]; OUT, VIEW = args[0], (args[1] if len(args) > 1 else None)
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
UP = Vector((0, 0, 1)); rnd = random.uniform
def on(a, e): return Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0, b=1): return max(a, min(b, x))

# ---- The leaves' pictures: four sprigs to a square, each a bunch of leaves drawn one over another from the back (dark) to the
# front (bright), every leaf with its rib and its shaded half. Drawn four times as big and brought down, so an edge is clean
S = 128; K = 3
def leaf_mask(kind, X, Y):   # (X along the leaf, 0 at its stalk to 1 at its tip; Y across, in the same measure)
    if kind == 'slim': w = 0.13 * np.sin(np.clip(X, 0, 1) * np.pi) ** 0.7
    elif kind == 'lobed': w = 0.3 * np.sin(np.clip(X, 0, 1) * np.pi) ** 0.6 * (0.78 + 0.3 * np.cos(X * 22)) * (0.55 + 0.6 * X)
    elif kind == 'hand':   # (the plane's: five points)
        a = np.arctan2(Y, X - 0.35); r = np.hypot(Y, X - 0.35); return r < 0.5 * (0.62 + 0.38 * np.cos(a * 5)) * np.where(np.abs(a) > 2.6, 0.6, 1)
    elif kind == 'round': w = 0.36 * np.sin(np.clip(X, 0, 1) ** 0.8 * np.pi) ** 0.6
    elif kind == 'fig':
        a = np.arctan2(Y, X - 0.4); r = np.hypot(Y, X - 0.4); return r < 0.5 * (0.72 + 0.28 * np.cos(a * 3.0)) * np.where(np.abs(a) > 2.5, 0.7, 1)
    else: w = 0.22 * np.sin(np.clip(X, 0, 1) * np.pi) ** 0.75
    return (X > 0) & (X < 1) & (np.abs(Y) < w)
def tile(paint):
    n = S * K; img = np.zeros((n, n, 4), np.float32); yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n; paint(img, xx, yy)
    im = img.reshape(S, K, S, K, 4); a = im[..., 3:4]; s = a.sum((1, 3)); rgb = (im[..., :3] * a).sum((1, 3)) / np.maximum(s, 1e-6); return np.concatenate([rgb, s / (K * K)], -1)
def part(img, xx, yy, x0, y0, x1, y1): n = img.shape[0]; a, b, c, d = (int(min(n, max(0, v * n))) for v in (x0, x1 + 0.01, y0, y1 + 0.01)); return img[c:d, a:b], xx[c:d, a:b], yy[c:d, a:b]   # (only where the stroke lies)
def put(img, xx, yy, x, y, ang, L, kind, col, thin=1):
    img, xx, yy = part(img, xx, yy, x - L, y - L, x + L, y + L)
    c, s = math.cos(ang), math.sin(ang); X = ((xx - x) * c + (yy - y) * s) / L; Y = (-(xx - x) * s + (yy - y) * c) / L / thin; m = leaf_mask(kind, X, Y)
    if not m.any(): return
    sh = np.where(Y > 0, 1.09, 0.88) * (0.86 + 0.26 * np.clip(X, 0, 1)); rib = np.abs(Y) < 0.022; sh = np.where(rib, sh * 1.2, sh)
    for k in range(3): img[..., k][m] = (col[k] * sh)[m]
    img[..., 3][m] = 1
def stick(img, xx, yy, x0, y0, x1, y1, w, col):
    img, xx, yy = part(img, xx, yy, min(x0, x1) - w, min(y0, y1) - w, max(x0, x1) + w, max(y0, y1) + w)
    dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy; t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0, 1); d = np.hypot(xx - x0 - t * dx, yy - y0 - t * dy); m = d < w * (1 - 0.6 * t)
    for k in range(3): img[..., k][m] = col[k]
    img[..., 3][m] = 1
# a bunch: leaves standing out from its middle, the far ones first and dark. base: colour of a lit leaf; old: of one here and there
def bunch(kind, base, old, n, L, thin=1, seed=0):
    r = random.Random(seed)
    def go(img, xx, yy):
        for _ in range(7): a = r.uniform(0, 6.283); stick(img, xx, yy, 0.5, 0.5, 0.5 + 0.36 * math.cos(a), 0.5 + 0.36 * math.sin(a), 0.011, (0.2, 0.15, 0.1))
        for i in range(n):
            f = i / n; d = (r.random() ** 0.6) * lerp(0.4, 0.3, f); a = r.uniform(0, 6.283); x, y = 0.5 + d * math.cos(a), 0.5 + d * math.sin(a); g = a + r.uniform(-1.0, 1.0); l = L * r.uniform(0.75, 1.15)
            lim = 0.5 - 0.02; k = lerp(0.46, 1.08, f ** 1.1) * r.uniform(0.9, 1.1); c = old if r.random() < 0.08 else base
            if max(abs(x + l * math.cos(g) - 0.5), abs(y + l * math.sin(g) - 0.5)) > lim: g += 3.1416
            put(img, xx, yy, x, y, g, l, kind, [q * k * r.uniform(0.94, 1.06) for q in c], thin)
    return go
# needles: a tuft of the pine's, standing out all round from a twig's end
def tuft(base, seed):
    r = random.Random(seed)
    def go(img, xx, yy):
        for i in range(150):
            f = i / 150; c = r.uniform(0, 6.283), r.random() ** 0.5 * 0.2; x, y = 0.5 + c[1] * math.cos(c[0]), 0.5 + c[1] * math.sin(c[0]); a = c[0] + r.uniform(-0.7, 0.7) if r.random() < 0.85 else r.uniform(0, 6.283); l = r.uniform(0.17, 0.29); k = lerp(0.45, 1.1, f) * r.uniform(0.88, 1.12)
            stick(img, xx, yy, x, y, x + l * math.cos(a), y + l * math.sin(a), 0.0125, [q * k for q in base])
    return go
# a bough of the fir's: its stem along the picture (from the left), needled twigs off both sides, shorter to the tip
def bough(base, seed):
    r = random.Random(seed)
    def go(img, xx, yy):
        for ly in range(3):
            for i in range(17):
                t = (i + r.uniform(-0.3, 0.3)) / 17; x = 0.02 + 0.9 * t
                for s in (-1, 1):
                    l = (0.47 * (1 - t) ** 0.75 + 0.06) * r.uniform(0.75, 1.05); a = s * r.uniform(0.85, 1.15); x1, y1 = x + l * math.cos(a), 0.5 + l * math.sin(a); k = lerp(0.5, 1.05, ly / 2) * r.uniform(0.88, 1.1); y1 = min(0.985, max(0.015, y1)); x1 = min(0.985, x1)
                    if ly and r.random() < 0.25: continue
                    n = max(3, int(l * 26))
                    for j in range(n):
                        u = (j + 0.5) / n; px, py = lerp(x, x1, u), lerp(0.5, y1, u); nl = 0.055 * (1 - 0.4 * u)
                        for q in (-1, 1): b = a + q * 0.75; stick(img, xx, yy, px, py, px + nl * math.cos(b), py + nl * math.sin(b), 0.0085, [c * k * (0.85 + 0.3 * u) for c in base])
        stick(img, xx, yy, 0, 0.5, 0.9, 0.5, 0.012, (0.2, 0.14, 0.09))
    return go
# the cypress's: scaly plumes, all pointing up (the picture's right)
def plume(base, seed):
    r = random.Random(seed)
    def go(img, xx, yy):
        P = sorted([(r.uniform(0.04, 0.6), r.uniform(0.18, 0.82)) for _ in range(34)], key=lambda p: r.random())
        for i, (x, y) in enumerate(P):
            f = i / len(P); L = r.uniform(0.26, 0.38); g = (y - 0.5) * 0.7 + r.uniform(-0.2, 0.2); k = lerp(0.45, 1.12, f) * r.uniform(0.9, 1.1); m = 8
            for j in range(m):
                u = j / m; px, py = x + L * u * math.cos(g), y + L * u * math.sin(g); s = 0.034 * (1 - 0.75 * u)
                for q in (-1, 1): b = g + q * 0.6; stick(img, xx, yy, px, py, px + s * 1.5 * math.cos(b), py + s * 1.5 * math.sin(b), 0.013 * (1.2 - 0.7 * u), [c * k * (0.8 + 0.35 * u) for c in base])
    return go
# the broom's: green whips standing up (to the picture's right), hung with yellow flowers towards their ends
def whips(base, flower, seed):
    r = random.Random(seed)
    def go(img, xx, yy):
        for i in range(30):
            f = i / 30; x, y = r.uniform(0.0, 0.2), 0.5 + r.uniform(-0.2, 0.2); g = (y - 0.5) * 1.6 + r.uniform(-0.2, 0.2); L = r.uniform(0.55, 0.8); x1, y1 = x + L * math.cos(g), min(0.98, max(0.02, y + L * math.sin(g))); k = lerp(0.5, 1.1, f)
            stick(img, xx, yy, x, y, x1, y1, 0.012, [c * k for c in base])
            for j in range(9):
                u = r.uniform(0.3, 1.0)
                if r.random() < 0.3: continue
                px, py = lerp(x, x1, u), lerp(y, y1, u); b = g + r.choice((-1, 1)) * 0.9; stick(img, xx, yy, px, py, px + 0.032 * math.cos(b), py + 0.032 * math.sin(b), 0.021 * r.uniform(0.8, 1.2), [c * k * r.uniform(0.9, 1.1) for c in flower])
    return go
# a fern's frond, along the picture from the left: leaflets off both sides, longest a third of the way up
def frond(base, seed):
    r = random.Random(seed)
    def go(img, xx, yy):
        n = 15   # (few and broad: finer ones fell under half a texel and the whole frond was cut away)
        for i in range(n):
            t = (i + 0.5) / n; x = 0.03 + 0.93 * t; l = 0.46 * (math.sin(math.pi * min(1, t * 0.8 + 0.18)) ** 1.1) * (1 - t * 0.35) + 0.015
            for s in (-1, 1): put(img, xx, yy, x, 0.5, s * (1.25 - 0.35 * t), l * r.uniform(0.94, 1.05), 'oval', [c * (0.82 + 0.3 * t) * (1.0 if s > 0 else 0.86) * (1.08 if i % 2 else 0.92) for c in base], 0.62)
        stick(img, xx, yy, 0, 0.5, 0.97, 0.5, 0.016, (0.3, 0.33, 0.16))
    return go
C = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
LEAF = {
    'oak': lambda i: bunch('lobed', C('6f8a3c'), C('9a8a3e'), 60, 0.25, seed=i), 'olive': lambda i: bunch('slim', C('8b9a72'), C('b3bb98'), 95, 0.27, seed=10 + i),
    'plane': lambda i: bunch('hand', C('7d9a40'), C('b09a42'), 40, 0.27, seed=20 + i), 'holm': lambda i: bunch('oval', C('566f38'), C('7c8a50'), 78, 0.2, seed=30 + i),
    'poplar': lambda i: bunch('round', C('93a468'), C('c0bd7a'), 62, 0.17, seed=40 + i), 'fig': lambda i: bunch('fig', C('6c9040'), C('a8a048'), 34, 0.29, seed=50 + i),
    'pome': lambda i: bunch('oval', C('7f9c42'), C('b8803a'), 80, 0.19, 0.8, seed=60 + i), 'pine': lambda i: tuft(C('5f7d48'), 70 + i), 'fir': lambda i: bough(C('4c6b48'), 80 + i), 'cypress': lambda i: plume(C('4c6740'), 90 + i),
    'myrtle': lambda i: bunch('oval', C('5d7f3e'), C('e8e4d4'), 95, 0.16, 0.9, seed=100 + i), 'sumach': lambda i: bunch('oval', C('a8502c'), C('c98a35'), 85, 0.21, 0.75, seed=110 + i), 'laurel': lambda i: bunch('oval', C('7a9844'), C('a8b060'), 70, 0.2, seed=120 + i),
    'broom': lambda i: whips(C('6a8440'), C('e0b52a'), 130 + i), 'fern': lambda i: frond(C('6f9440'), 140 + i),
}
def leaves(kind):
    A = np.zeros((2 * S, 2 * S, 4), np.float32)
    for i in range(4): A[(i // 2) * S:(i // 2 + 1) * S, (i % 2) * S:(i % 2 + 1) * S] = tile(LEAF[kind](i))
    # (the see-through parts take the colour of what is near them, so no dark rim shows where the picture is brought down)
    rgb, a = A[..., :3].copy(), A[..., 3]; w = (a > 0.3).astype(np.float32)[..., None]; c = rgb * w
    for _ in range(24): c2 = sum(np.roll(c, s, x) for x in (0, 1) for s in (-1, 1)); w2 = sum(np.roll(w, s, x) for x in (0, 1) for s in (-1, 1)); f = (w < 1e-3) & (w2 > 0); c = np.where(f, c2 / np.maximum(w2, 1e-6), c); w = np.where(f, 1, w)
    A[..., :3] = c / np.maximum(w, 1e-6)
    p = os.path.abspath(f'{OUT}/tex/cv-{kind}.png'); im = bpy.data.images.new(kind, 2 * S, 2 * S, alpha=True); im.pixels = A[::-1].ravel().tolist(); im.filepath_raw = p; im.file_format = 'PNG'; im.save()
    subprocess.run(['magick', p, '-define', 'webp:lossless=true', '-define', 'webp:exact=true', p[:-3] + 'webp'], check=True); (os.remove(p) if not VIEW else os.replace(p, f'{VIEW}/leaf-{kind}.png'))

# ---- The wood. A limb is a line of points, each with how thick it is there
class Limb:
    def __init__(s, pts, rad, core=True, under=0): s.p, s.r, s.core, s.under = pts, rad, core, under; s.d = [0]; [s.d.append(s.d[-1] + (pts[i] - pts[i - 1]).length) for i in range(1, len(pts))]
    def at(s, t): x = t * (len(s.p) - 1); i = min(int(x), len(s.p) - 2); return s.p[i].lerp(s.p[i + 1], x - i), lerp(s.r[i], s.r[i + 1], x - i), (s.p[i + 1] - s.p[i]).normalized()
def grow(p, d, L, r0, r1, n=6, wander=0.18, up=0.1, core=True, pw=1):   # (from p the way d, L long; up: how it bends to the light, or droops)
    d = d.normalized(); P, R = [p.copy()], [r0]
    for i in range(n): d = (d + Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))) * wander + UP * up).normalized(); P.append(P[-1] + d * L / n); R.append(lerp(r0, r1, ((i + 1) / n) ** pw))
    return Limb(P, R, core)
def roots(r, n, reach, a0=0, z=0.34):   # (they leave the trunk low and go under soon: a foot, not legs)
    out = []
    for i in range(n):
        a = a0 + 6.283 * (i + rnd(-0.22, 0.22)) / n; L = reach * rnd(0.7, 1.25); d = on(a, 0); k = rnd(0.9, 1.2); b = on(a + 1.57, 0) * rnd(-0.35, 0.35) * L
        out.append(Limb([d * r * 0.3 + UP * z * rnd(1.1, 1.6), d * r * 0.98 + UP * z * 0.3, d * (r + L * 0.35) - UP * 0.02, d * (r + L * 0.7) + b * 0.5 - UP * 0.15, d * (r + L) + b - UP * 0.42], [r * 0.46 * k, r * 0.42 * k, r * 0.27 * k, r * 0.17 * k, r * 0.08], under=r * 0.35))
    return out
def trunk(h, r, top, lean=0.0, wander=0.05, n=8, flare=0.35):   # (r: its girth at a metre; top: at h)
    a = rnd(0, 6.283); q = Vector((0, 0, 0)); P, R = [], []
    for i in range(n + 1):
        t = i / n; z = -0.6 + (h + 0.6) * t; k = max(0, z); q += Vector((rnd(-1, 1), rnd(-1, 1), 0)) * wander * (0 if k == 0 else 1); P.append(Vector((q.x + math.cos(a) * lean * k, q.y + math.sin(a) * lean * k, z))); R.append(lerp(r, top, clamp((z - 1) / max(h - 1, 0.1))) * (1 + flare * math.exp(-max(0, z) / 0.45)))
    return Limb(P, R)

# the limbs fused into one solid, its bark's flutes and lumps pressed into it, and brought down to so many faces
def fuse(limbs, tris, vox=0.05, flute=(5, 0.1), twist=0.0, lump=0.05, hollow=None, seed=0):
    bm = bmesh.new()
    for l in limbs:
        rings = []; m = 10
        for i, p in enumerate(l.p):
            d = (l.p[min(i + 1, len(l.p) - 1)] - l.p[max(i - 1, 0)]).normalized(); x = d.orthogonal().normalized(); y = d.cross(x); r = max(l.r[i], vox * 1.1); rings.append([bm.verts.new(p + (x * math.cos(k * 6.2832 / m) + y * math.sin(k * 6.2832 / m)) * r) for k in range(m)])
        for i in range(len(rings) - 1):   # (the ring turned to meet the next with least twist)
            a, b = rings[i], rings[i + 1]; s = min(range(m), key=lambda s: sum((a[k].co - b[(k + s) % m].co).length_squared for k in range(m))); rings[i + 1] = b = b[s:] + b[:s]
            for k in range(m): bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = bpy.data.objects.new('wood', bpy.data.meshes.new('wood')); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o)
    mod(o, 'REMESH', mode='VOXEL', voxel_size=vox, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(3): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update(); s = Vector((seed * 3.7, seed * 1.9, seed)); T = limbs[0]; H = T.p[-1].z
    for v in bm.verts:
        q = v.co; z = max(0, q.z); off = (0, 0)
        if q.z < H + 0.3:
            c, r, _ = T.at(clamp((q.z + 0.6) / (H + 0.6))); a = math.atan2(q.y - c.y, q.x - c.x); d = math.hypot(q.x - c.x, q.y - c.y); near = clamp(1.6 - d / max(r, 0.05) * 0.8) if z > 0.4 else 1
            f = flute[0] * a + twist * z + 1.3 * noise.noise(Vector((z * 0.35, seed, 0))); w = flute[1] * r * (0.55 + 0.75 * math.exp(-z / 1.2)) * near; k = -abs(math.sin(f / 2)) ** 0.7
            v.co += v.normal * w * (k + 0.55)
            if hollow:   # (the old olive's bole open on one side)
                ha, hz, hh = hollow; e = ((a - ha - twist * 0.25 * (z - hz) + 9.4248) % 6.2832 - 3.1416) / 0.34, (z - hz) / hh; g = e[0] * e[0] + e[1] * e[1]
                if g < 1 and near > 0.5: v.co += (Vector((c.x, c.y, q.z)) - q) * (1 - g) ** 0.6 * 0.72
        v.co += v.normal * (noise.noise(q * 1.3 + s) * lump + noise.noise(q * 3.4 + s) * lump * 0.45)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, -0.55)), plane_no=Vector((0, 0, -1)), clear_outer=True)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < -0.5 and f.normal.z < -0.8], context='FACES')
    bm.to_mesh(o.data); bm.free(); mod(o, 'DECIMATE', ratio=min(1, tris / sum(len(p.vertices) - 2 for p in o.data.polygons)), use_collapse_triangulate=True)
    return o
def tube(bm, l, m=4):   # (a twig: too thin to be worth fusing; its foot is inside what it grows from)
    rings = []
    for i, p in enumerate(l.p):
        d = (l.p[min(i + 1, len(l.p) - 1)] - l.p[max(i - 1, 0)]).normalized(); x = d.cross(Vector((0.3, 0.5, 0.81))).normalized(); y = d.cross(x); rings.append([bm.verts.new(p + (x * math.cos(k * 6.2832 / m) + y * math.sin(k * 6.2832 / m)) * l.r[i]) for k in range(m)])
    for a, b in zip(rings, rings[1:]):
        for k in range(m): bm.faces.new((a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]))
# where a point lies on the bark: the limb it is on (the nearest to its skin), how far along and which way round
def bark_at(limbs, q):
    best = None
    for li, l in enumerate(limbs):
        for i in range(len(l.p) - 1):
            a, b = l.p[i], l.p[i + 1]; e = b - a; t = clamp((q - a).dot(e) / max(e.length_squared, 1e-9)); c = a + e * t; r = lerp(l.r[i], l.r[i + 1], t); d = (q - c).length - r + l.under   # (a root's bark is the trunk's till it is well out of it)
            if best is None or d < best[0]: best = (d, li, i, t, c, r)
    return best
def wood_uv(o, limbs, kind=0):   # (kind: which bark, wood.js: 0 furrowed, 1 the plane's, 2 the poplar's)
    uv = o.data.uv_layers.new(name='UVMap').data; V = o.data.vertices
    for p in o.data.polygons:
        _, li, i, t, c, r = bark_at(limbs, p.center); l = limbs[li]; e = (l.p[i + 1] - l.p[i]).normalized(); x = e.cross(Vector((0.13, 0.99, 0.05))).normalized(); y = e.cross(x); u0 = None
        for k in p.loop_indices:
            q = V[o.data.loops[k].vertex_index].co; w = q - l.p[i]; a = math.atan2((q - c).dot(y), (q - c).dot(x))
            if u0 is None: u0 = a
            while a - u0 > math.pi: a -= 2 * math.pi
            while a - u0 < -math.pi: a += 2 * math.pi
            uv[k].uv = (a * max(r, 0.05) + li * 1.37, l.d[i] + w.dot(e) + (li * 2.11) % 50 + 20 + 1000 * kind)
# the bark's colour: what lies in a crook or a flute dark, damp up its foot, broad blotches of its own
def wood_paint(o, tone, foot=0.62, moss=0.0):
    bm = bmesh.new(); bm.from_mesh(o.data); tree = BVHTree.FromBMesh(bm); D = []
    for i in range(24): z = 1 - (i + 0.5) / 24 * 1.6; t = i * 2.39996; r = math.sqrt(max(0, 1 - z * z)); D.append(Vector((r * math.cos(t), r * math.sin(t), z)))
    att = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); seen = {}
    for p in o.data.polygons:
        for li in p.loop_indices:
            v = o.data.vertices[o.data.loops[li].vertex_index]; key = v.index
            if key not in seen:
                hit = tot = 0; N = v.normal
                for d in D:
                    w = d.dot(N)
                    if w <= 0.05: continue
                    tot += w; at = tree.ray_cast(v.co + N * 0.04 + d * 0.02, d, 1.1)[0]; hit += w if at is None else w * (at - v.co).length / 1.1 * 0.5
                ao = (hit / tot if tot else 1) ** 1.3; seen[key] = (0.35 + 0.65 * ao) * (0.9 + 0.22 * noise.noise(v.co * 0.8)) * lerp(foot, 1, clamp((v.co.z + 0.15) / 1.3))
            L = seen[key]; att.data[li].color = (tone[0] * L, tone[1] * L, tone[2] * L, 1)
    bm.free()
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]   # (one for all three versions: a copy's name would get a number)
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; nt.links.new(a.outputs['Color'], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']); return mt

# ---- The leaves. A clump is a round of cards about a middle: (middle, its three half-sizes). Each card faces about outwards and
# is lit as the clump's round side would be, half as the whole crown's; dark where it hangs under or lies among the others
class Card:
    __slots__ = ('p', 'x', 'y', 'n', 'k', 't', 'pic')
    def __init__(s, p, x, y, n, k, t, pic): s.p, s.x, s.y, s.n, s.k, s.t, s.pic = p, x, y, n, k, t, pic
def crown(clumps, size, per, under=0.45, tilt=0.55):
    mid = sum((c[0] for c in clumps), Vector()) / len(clumps); lo, hi = min(c[0].z - c[1].z for c in clumps), max(c[0].z + c[1].z for c in clumps); out = []
    inside = lambda q, but: sum(clamp(1.25 - math.sqrt(sum(((q[i] - c[i]) / r[i]) ** 2 for i in range(3)))) for j, (c, r) in enumerate(clumps) if j != but)
    for j, (c, r) in enumerate(clumps):
        hue = rnd(-1, 1); n = int(per * (r.x * r.y + r.x * r.z * 2) / 3); a0 = rnd(0, 6.283)
        for i in range(n):
            z = 1 - 2 * (i + 0.5) / n; a = a0 + i * 2.39996 + rnd(-0.3, 0.3); d = Vector((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
            if z < -0.35 and rnd(0, 1) > under: continue
            k = rnd(0.68, 1.0); p = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z)) * k; bury = inside(p, j)
            if bury > 0.62: continue   # (deep in the next clump: never seen)
            o = Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized(); f = (o + Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))) * tilt).normalized(); x = f.cross(on(rnd(0, 6.283), rnd(-1, 1))).normalized(); y = f.cross(x); s = size * rnd(0.8, 1.2)
            g = (p - mid); g.z = (p.z - lo) * 0.9; n_ = (o + g.normalized() * 0.55 + UP * 0.12).normalized(); L = lerp(0.42, 1.06, clamp(0.5 + 0.5 * d.z) ** 0.8) * lerp(0.62, 1.05, clamp((p.z - lo) / (hi - lo))) * (1 - 0.55 * bury) * lerp(0.78, 1, (k - 0.68) / 0.32)
            out.append(Card(p, x * s / 2, y * s / 2, n_, L, (1 + hue * 0.05, 1, 1 - hue * 0.07), int(rnd(0, 4))))
    return out
def cards_mesh(name, cards, leaf):
    me = bpy.data.meshes.new(name); V, F, U, N, Cc = [], [], [], [], []
    for c in cards:
        i = len(V); V += [c.p - c.x - c.y, c.p + c.x - c.y, c.p + c.x + c.y, c.p - c.x + c.y]; F.append((i, i + 1, i + 2, i + 3)); u0, v0 = (c.pic % 2) * 0.5, 0.5 - (c.pic // 2) * 0.5; e = 0.004
        U += [(u0 + e, v0 + e), (u0 + 0.5 - e, v0 + e), (u0 + 0.5 - e, v0 + 0.5 - e), (u0 + e, v0 + 0.5 - e)]; N += [c.n] * 4 if isinstance(c.n, Vector) else c.n; Cc += [(clamp(c.k * c.t[0]), clamp(c.k * c.t[1]), clamp(c.k * c.t[2]), 1)] * 4
    me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap').data
    for i, q in enumerate(U): uv[i].uv = q
    att = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for i, q in enumerate(Cc): att.data[i].color = q
    me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set([tuple(n) for n in N]); me.materials.append(material('tex:cv-' + leaf)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
# Nothing hangs lower than 2.9 m on the meadows' trees at their smallest (the hero walks under them all: tests/suites/woods.mjs):
# a sprig a little too low is lifted, one far too low left out. SMALL: the smallest each is grown to (world/flora.js)
SMALL = dict(oak=0.95, olive=0.95, plane=1.0, holm=0.95, poplar=0.95, fig=0.95, pome=0.9, cypress=0.85)
def clear(cards, low):
    out = []
    for c in cards:
        z = c.p.z - abs(c.x.z) - abs(c.y.z)
        if z < low - 0.7: continue
        out.append(c if z >= low else Card(c.p + UP * (low - z), c.x, c.y, c.n, c.k, c.t, c.pic))
    return out
def thin(cards, n, k, pull=0):
    out = []
    for i, c in enumerate(cards):
        if i % n == 0: out.append(Card(c.p, c.x * k, c.y * k, c.n, c.k * (1 - pull), c.t, c.pic))
    return out

# ---- The kinds: each gives its limbs, its twigs and its cards
def spread(T, n, h0, h1, L, r, e=(0.3, 0.7), up=0.1, wander=0.16, a0=None, pw=1):   # (n limbs off the trunk T between heights h0 and h1, turning round it)
    a0 = rnd(0, 6.283) if a0 is None else a0; out = []
    for i in range(n):
        t = (i + 0.5) / n; h = lerp(h0, h1, t) + rnd(-0.2, 0.2); c, rr, _ = T.at(clamp((h + 0.6) / (T.p[-1].z + 0.6))); a = a0 + i * 2.39996 + rnd(-0.3, 0.3); l = L * rnd(0.8, 1.15) * lerp(1.05, 0.75, t); k = min(r * rnd(0.85, 1.1), rr * 0.85); out.append(grow(c, on(a, lerp(e[0], e[1], t)), l, k, k * 0.36, 6, wander, up, pw=pw))
    return out
def fork(limbs, n, L, r1=0.05, spread_=0.8, up=0.12, at=(0.4, 0.85)):   # (branches off the limbs)
    out = []
    for l in limbs:
        a = rnd(0, 6.283)
        for i in range(n):
            t = lerp(at[0], at[1], (i + 0.5) / n) + rnd(-0.06, 0.06); p, r, d = l.at(t); s = d.cross(UP).normalized() * (1 if (i + int(a * 2)) % 2 else -1); q = (d + s * spread_ * rnd(0.7, 1.2) + UP * rnd(0, 0.5)).normalized(); out.append(grow(p, q, L * rnd(0.75, 1.2), r * 0.72, r1, 5, 0.18, up))
    return out
def reach_to(p, d, q, r0, r1, n=6, wander=0.1, core=True, pw=1):   # (a limb from p, setting out the way d, that bends round to end at q)
    L = (q - p).length; m = p + d.normalized() * L * 0.5; P, R = [], []
    for i in range(n + 1): t = i / n; w = wander * L * 0.35 * math.sin(math.pi * t); P.append(p.lerp(m, t).lerp(m.lerp(q, t), t) + Vector((rnd(-1, 1), rnd(-1, 1), rnd(-0.7, 0.7))) * w); R.append(lerp(r0, r1, t ** pw))
    return Limb(P, R, core)
# A broad crown is laid out first, as clumps over a dome (R wide, from low to H): a ring of them hanging out over the limbs' ends,
# a ring above and further in, one or two on top, no two alike; then the wood is grown out to meet them, the lower from the
# trunk's fork and the upper from the leader, so every clump has the arm that bears it and the sky shows between
def broad(H, r, h, R, low, rings, clump, leaf, tone, size=1.2, per=34, lr=0.3, flute=(5, 0.12), lean=0.05, twist=0.0, squash=0.74, rootn=6, reach=1.0, top=0.62, wander=0.14, tris=1150, hollow=None, lump=0.06, stems=1, under=0.42):
    T = trunk(h, r, r * top, lean, 0.05 * r * 3, flare=0.3); F = T.p[-1]; cl = []; n = len(rings)
    for k, (m, f) in enumerate(rings):   # (m clumps at f of the crown's width)
        u = k / max(1, n - 1); a0 = rnd(0, 6.283)
        for i in range(m):
            c = clump * rnd(0.8, 1.2) * lerp(1.05, 0.86, u); z = lerp(low + c * squash * 0.95, H - c * squash * 0.95, u ** 0.9) + rnd(-0.35, 0.5) * (1 if 0 < u < 1 else 0.6 if u == 0 else 0); a = a0 + 6.283 * (i + rnd(-0.22, 0.22)) / m; d = R * f * rnd(0.82, 1.12)
            q = Vector((F.x * 0.7, F.y * 0.7, 0)) + on(a, 0) * (d - c * 0.45 if f else rnd(0, 0.3)); q.z = max(z, low + c * squash * 0.95); cl.append((q, Vector((c, c * rnd(0.86, 1.12), c * squash * rnd(0.9, 1.12))), k))
    A, B, extra = [], [], []; topc = max(cl, key=lambda c: c[0].z); lead = reach_to(F - UP * 0.25, UP + Vector((rnd(-.4, .4), rnd(-.4, .4), 0)), topc[0] - UP * topc[1].z * 0.3, r * top * 0.92, 0.07, 7, wander)
    for i in range(stems - 1): a = 2.2 * i + rnd(0, 1); q = min(cl, key=lambda c: abs((math.atan2(c[0].y, c[0].x) - a + 9.42) % 6.283 - 3.14) + c[0].z * 0.05); extra.append(reach_to(on(a, 0) * r * 0.9 - UP * 0.4, on(a, 1.3), q[0] - UP * q[1].z * 0.3, r * 0.75, 0.06, 7, 0.1, pw=0.8))
    for q, c, k in cl:
        if q is topc[0]: continue
        out = Vector((q.x - F.x, q.y - F.y, 0)); aim = q - UP * c.z * 0.35
        if k == 0: t = rnd(0.78, 1.0); p, rr, _ = T.at((h * t + 0.6) / (h + 0.6)); A.append(reach_to(p, out.normalized() * rnd(0.9, 1.3) + UP * rnd(0.5, 1.1), aim, min(lr * rnd(0.85, 1.12), rr * 0.8), 0.06, 7, wander, pw=0.8))
        elif rnd(0, 1) < 0.5 and A: l = min(A, key=lambda l: (l.at(0.45)[0] - aim).length); p, rr, d = l.at(rnd(0.4, 0.55)); B.append(reach_to(p, d + UP * 0.8, aim, rr * 0.75, 0.05, 5, wander))
        else: p, rr, d = lead.at(clamp((aim.z - F.z) / max(topc[0].z - F.z, 0.1) * 0.6, 0.1, 0.7)); B.append(reach_to(p, d + out.normalized() * 0.9, aim, rr * 0.72, 0.05, 5, wander))
    tw = []
    for l in A + B + [lead] + extra:
        for _ in range(3): p, rr, d = l.at(rnd(0.55, 0.97)); tw.append(grow(p, d + on(rnd(0, 6.283), rnd(-0.1, 1.0)) * 1.1, clump * rnd(0.6, 1.0), min(0.05, rr * 0.8), 0.014, 3, 0.2, 0.06, core=False))
    if hollow is None and leaf in ('oak', 'olive', 'plane', 'holm'):   # (a dead limb, broken short, on the old ones)
        p, rr, _ = T.at((h * rnd(0.6, 0.75) + 0.6) / (h + 0.6)); a = rnd(0, 6.283); A.append(grow(p, on(a, 0.4), r * 2.2, r * 0.3, r * 0.12, 3, 0.15, 0.08))
    mid = [(q, c) for q, c, _ in cl]; cards = crown(mid, size, per, under)
    return dict(W=[T, lead] + A + B + extra + roots(r * 0.95, rootn, reach), tw=tw, cards=cards, leaf=leaf, tone=tone, tris=tris, fuse=dict(flute=flute, twist=twist, hollow=hollow, lump=lump))
def giant(H, r, h, R, rings, clump, k=2.6, lean=0.02, seed=0):   # (a giant of the old forest: an oak drawn small and grown k times over once it is one solid, on great roots like walls; bare for thirty metres, its crown the forest's roof)
    T = broad(H, r, h, R, h - 0.9, rings, clump, 'oak', (0.13, 0.09, 0.058), 1.05, 40, 0.27, (8, 0.17), lean, rootn=0, top=0.56, wander=0.12, tris=1750, lump=0.05); T['W'] += roots(r * 0.92, 8, 1.15, z=0.85) + roots(r * 0.8, 5, 0.6, 0.4, 0.5); T['k'] = k; return T
def pine(H, r, bare, n, L, size, per, tone, flat=0.42, lean=0.05, clump=1.25):   # (the black pine: a bare trunk, then arms with flat clouds of needles on them, wider and flatter to the top)
    T = trunk(H * 0.93, r, 0.09, lean, 0.09, 10, 0.3); A = []; cl = []
    for i in range(n):
        t = (i + 0.5) / n; h = lerp(bare, H * 0.88, t ** 0.92); c, rr, _ = T.at((h + 0.6) / (T.p[-1].z + 0.6)); a = i * 2.39996 + rnd(-0.4, 0.4); l = L * rnd(0.75, 1.2) * (1 - 0.62 * abs(t - 0.32) ** 1.3 * 1.5); A.append(grow(c, on(a, rnd(-0.05, 0.3)), l, min(0.13, rr * 0.7), 0.045, 5, 0.12, 0.09))
        k = clump * rnd(0.85, 1.2) * lerp(1, 0.8, t); p = A[-1].p[-1]; cl.append((p + UP * 0.15, Vector((k, k * rnd(0.85, 1.1), k * flat))))
        if l > 1.8: q = A[-1].at(0.62)[0] + on(a + rnd(-1, 1), 0.2) * 0.5; cl.append((q + UP * 0.3, Vector((k * 0.75, k * 0.75, k * flat * 0.9))))
    cl.append((T.p[-1] + UP * 0.1, Vector((clump * 0.95, clump * 0.95, clump * 0.6)))); tw = [grow(l.at(0.8)[0], on(rnd(0, 6.283), rnd(0, 0.5)), 0.8, 0.035, 0.012, 2, 0.1, 0.1, core=False) for l in A for _ in range(2)]
    st = [grow(T.at((h + 0.6) / (T.p[-1].z + 0.6))[0], on(rnd(0, 6.283), rnd(-0.1, 0.3)), rnd(0.5, 1.0), 0.05, 0.02, 2, 0.1, 0, core=False) for h in [rnd(1.9, bare) for _ in range(5)]]   # (dead stubs up the bare trunk)
    return dict(W=[T] + A + roots(r * 0.95, 5, 0.75), tw=tw + st, cards=crown(cl, size, per, 0.35, 0.8), leaf='pine', tone=tone, tris=1000, fuse=dict(flute=(6, 0.09), lump=0.05))
def fir(H, r, bare, n, L, tone, leaf='fir'):   # (boughs all the way up, turning round the trunk, each a roof of two wings a side: the low ones long and hanging, the top ones reaching up; no two at one height)
    T = trunk(H * 0.985, r, 0.04, 0.02, 0.03, 10, 0.32); A, cards = [], []
    for i in range(n):
        t = (i + rnd(-0.4, 0.4)) / (n - 1); t = clamp(t); h = lerp(bare, H * 0.97, t ** 0.92); c = T.at((h + 0.6) / (T.p[-1].z + 0.6))[0]; a = i * 2.39996 + rnd(-0.35, 0.35); lob = 0.85 + 0.3 * noise.noise(Vector((math.cos(a) * 1.2, math.sin(a) * 1.2, h * 0.5)))
        l = (L * (1 - t) ** 0.85 * lob + 0.34) * rnd(0.84, 1.14); e = lerp(0.1, 0.85, t ** 1.4) + rnd(-0.1, 0.1); d = on(a, e); m1 = c + d * l * 0.5; tip = m1 + (d - UP * lerp(0.75, 0.1, t)).normalized() * l * 0.52
        if l > 0.9: A.append(Limb([c, m1, m1.lerp(tip, 0.7)], [0.045 + 0.02 * l * (1 - t), 0.034, 0.01], False))
        w = l * rnd(0.42, 0.52); side = d.cross(UP).normalized(); hue = rnd(-1, 1); L_ = lerp(0.6, 1.06, t) * rnd(0.85, 1.08); pic = int(rnd(0, 4))
        for s in (-1, 1):
            for (p0, p1, u0, u1, hg) in ((c, m1, 0.0, 0.5, 0.38), (m1, tip, 0.5, 1.0, 0.55)):
                h0 = UP * -(0.38 if u0 == 0 else 0.46) * w; h1 = UP * -0.46 * w if u0 == 0 else UP * -0.6 * w; cards.append((p0, p1, p0 + side * s * w + h0, p1 + side * s * w * 0.94 + h1, u0, u1, s, pic, (side * s * 0.45 + UP * 0.6 + on(a, 0) * 0.6).normalized(), L_, hue))
    return dict(W=[T] + roots(r * 0.95, 5, 0.65), tw=A, wings=cards, leaf=leaf, tone=tone, tris=460, fuse=dict(flute=(5, 0.08), lump=0.04))
def cypress(H, r, bare, R, size, tone):   # (a dark flame: plumes standing up all over a spindle)
    T = trunk(H * 0.8, r, 0.05, 0.01, 0.02, 8, 0.35); cards = []; n = int(H * R * 21); out = lambda u: R * (math.sin(math.pi * min(1, (u * 0.93 + 0.07)) ** 0.62) ** 0.75)
    for i in range(n):
        u = (i + 0.5) / n; u = u ** 1.05; a = i * 2.39996; q = out(u) * rnd(0.62, 1.0) + 0.05; k = q / max(out(u), 0.1); h = lerp(bare, H - size * 0.45, u); d = on(a, 0); p = Vector((0, 0, h)) + d * q; f = (d + UP * 0.15 + Vector((rnd(-1, 1), rnd(-1, 1), 0)) * 0.45).normalized(); up = (UP + d * rnd(-0.05, 0.22) * (1 if u < 0.8 else -0.6)).normalized(); x = up; y = up.cross(f).normalized(); s = size * rnd(0.8, 1.2) * lerp(1, 0.75, u)
        lob = 0.5 + 0.5 * noise.noise(Vector((d.x * 1.6, d.y * 1.6, h * 0.55))); cards.append(Card(p + d * (lob - 0.5) * 0.3, x * s * 0.62, y * s * 0.42, (d + UP * 0.35).normalized(), lerp(0.5, 1.05, clamp((k - 0.6) / 0.4)) * lerp(0.72, 1.08, u) * lerp(0.72, 1.12, lob), (1 + 0.05 * rnd(-1, 1), 1, 0.97), int(rnd(0, 4))))
    A = [Limb([T.at((h + 0.6) / (H * 0.8 + 0.6))[0], Vector((0, 0, h + 0.8)) + on(a, 0) * R * 0.5], [0.05, 0.015], False) for h, a in [(bare - 0.3 + rnd(0, 1.2), rnd(0, 6.283)) for _ in range(9)]]
    return dict(W=[T] + roots(r * 0.95, 5, 0.6), tw=A, cards=cards, leaf='cypress', tone=tone, tris=420, fuse=dict(flute=(6, 0.12), lump=0.04))
def dead(H, r, n, L, tone, sub=1, lean=0.08, broken=True):   # (a snag: its top broken off, its arms bare)
    T = trunk(H * 0.75 if broken else H * 0.9, r, r * 0.5 if broken else 0.06, lean, 0.12, 8, 0.3); A = spread(T, n, H * 0.35, H * 0.72, L, r * 0.5, (0.35, 1.0), 0.08, 0.26); B = fork(A, 2, L * 0.6, 0.03, 0.9, 0.1); tw = []
    if broken:
        p, q, _ = T.at(1)
        for i in range(6): a = 1.05 * i + rnd(-0.3, 0.3); tw.append(Limb([p + on(a, 0) * q * 0.6 - UP * 0.3, p + on(a, 0) * q * 0.72 + UP * rnd(0.15, 0.7)], [q * 0.42, 0.015], False))
    tw += [grow(l.at(rnd(0.5, 0.95))[0], on(rnd(0, 6.283), rnd(0, 0.9)), rnd(0.5, 1.1), 0.035, 0.008, 3, 0.3, 0.05, core=False) for l in A + B for _ in range(2 * sub)]
    return dict(W=[T] + A + B + roots(r * 0.95, 6, 0.9), tw=tw, cards=[], leaf=None, tone=tone, tris=1050, fuse=dict(flute=(5, 0.14), twist=0.35, lump=0.06))

# (as our light shows them: several times paler than they are here)
def shrub(H, R, leaf, size=0.6, per=70, clump=0.55, n=7, tone=(0.12, 0.095, 0.07), squash=0.85, stems=6):   # (a mound of clumps down to the ground, on stems that fork from its foot)
    cl = []; tw = []
    for i in range(n):
        u = i / max(1, n - 1); a = i * 2.39996 + rnd(-0.4, 0.4); c = clump * rnd(0.75, 1.2); d = max(0, R - c) * math.sqrt(1 - u) * rnd(0.8, 1.1); z = lerp(c * squash * 0.72, H - c * squash * 0.9, u ** 0.8 * rnd(0.8, 1.05) if u else 0); cl.append((on(a, 0) * d + UP * max(z, c * squash * 0.7), Vector((c, c * rnd(0.85, 1.15), c * squash * rnd(0.9, 1.15)))))
    for i in range(stems): q = cl[i % n][0]; tw.append(reach_to(on(i * 1.05, 0) * 0.07 - UP * 0.15, UP + on(rnd(0, 6.283), 0) * 0.7, q, 0.045, 0.014, 4, 0.12, core=False))
    return dict(W=[], tw=tw, cards=crown(cl, size, per, 0.25, 0.7), leaf=leaf, tone=tone)
def broomy(H, R, tone=(0.12, 0.1, 0.06)):   # (whips fanning up out of one foot)
    cards = []; n = 46
    for i in range(n):
        a = i * 2.39996 + rnd(-0.3, 0.3); u = (i + 0.5) / n; lean = lerp(0.12, 0.95, u); d = (UP * math.cos(lean) + on(a, 0) * math.sin(lean)).normalized(); L = H * rnd(0.75, 1.05) * lerp(1.0, 0.82, u); y = d.cross(on(rnd(0, 6.283), 0)).normalized(); p = on(a, 0) * 0.06 + d * L * 0.5
        cards.append(Card(p, d * L * 0.5, y * L * 0.3, (on(a, 0) * 0.7 + UP * 0.7).normalized(), lerp(0.72, 1.05, rnd(0, 1)), (1, 1, 1), int(rnd(0, 4))))
    return dict(W=[], tw=[grow(on(i * 1.26, 0) * 0.05 - UP * 0.15, UP + on(i * 1.26, 0) * 0.5, H * 0.5, 0.03, 0.01, 3, 0.1, 0, core=False) for i in range(5)], cards=cards, leaf='broom', tone=tone)
def ferny(L, n, tone=(0.1, 0.08, 0.05)):   # (fronds arching out all round from one crown, each a shallow roof of two wings)
    W = []
    for i in range(n):
        a = 6.283 * (i + rnd(-0.25, 0.25)) / n; l = L * rnd(0.75, 1.15); e = rnd(0.95, 1.3); p = on(a, 0) * 0.04; d = on(a, e); pic = int(rnd(0, 4)); side = Vector((-math.sin(a), math.cos(a), 0)); w = l * 0.27; hue = rnd(-1, 1); q = [p]
        for j in range(3): q.append(q[-1] + on(a, e - j * rnd(0.5, 0.65)) * l / 3)
        for s in (-1, 1):
            for j in range(3):
                lift = UP * w * 0.22; W.append((q[j], q[j + 1], q[j] + side * s * w + lift, q[j + 1] + side * s * w + lift, j / 3, (j + 1) / 3, s, pic, (UP + on(a, 0) * 0.3 - side * s * 0.25).normalized(), lerp(0.72, 1.05, j / 2), hue))
    return dict(W=[], tw=[Limb([Vector((0, 0, -0.1)), Vector((0, 0, 0.1))], [0.05, 0.02], False)], wings=W, leaf='fern', tone=tone, seg=6)
# ---- What lies on the forest floor, of the same wood: a tree the wind brought down long ago, the stub of one that rotted
# where it stood, a dead branch, roots humping out of the ground, driftwood. lie: turned to lie along x once it is carved,
# its middle so high over the ground; moss: how much of what faces up it has covered
def shards(p, r, n, lo, hi): return [Limb([p + on(a, 0) * r * 0.55 - UP * 0.25, p + on(a, 0) * r * rnd(0.6, 0.85) + UP * rnd(lo, hi)], [r * rnd(0.32, 0.46), 0.03], True) for a in [6.283 * (i + rnd(-0.3, 0.3)) / n for i in range(n)]]
def windfall(L, r, plate=False, tone=(0.105, 0.082, 0.06), moss=0.6, stubs=4, bend=0.05, tris=430, twist=0.1, lump=0.06):
    T = trunk(L, r, r * 0.68, 0.0, bend, 7, 0.5 if plate else 0.04); W = [T] + shards(T.p[-1], r * 0.68, 5, 0.1, 0.55)
    if plate: W += [grow(Vector((0, 0, -0.35)), on(6.283 * (i + rnd(-0.3, 0.3)) / 7, rnd(-0.35, 0.3)), rnd(0.55, 1.1), r * 0.5, 0.03, 3, 0.25, 0) for i in range(7)]
    for i in range(stubs): c, q, _ = T.at(rnd(0.3, 0.92)); a = rnd(0, 6.283); W.append(Limb([c, c + on(a, 0.6) * (q + rnd(0.12, 0.5))], [q * 0.42, q * rnd(0.16, 0.3)]))
    return dict(W=W, tw=[], cards=[], leaf=None, tone=tone, tris=tris, fuse=dict(flute=(5, 0.13), twist=twist, lump=lump), lie=r * 0.86 + 0.1, moss=moss, near=True)
def oldstump(h, r, moss=0.6, tone=(0.112, 0.086, 0.062)):
    T = trunk(h, r, r * 0.86, 0.0, 0.03, 5, 0.42); return dict(W=[T] + shards(T.p[-1], r * 0.86, 6, 0.05, 0.42) + roots(r * 0.95, 6, 0.6), tw=[], cards=[], leaf=None, tone=tone, tris=330, fuse=dict(flute=(6, 0.16), lump=0.05), pit=(h, r * 0.62), moss=moss, near=True)
def bough(L, r, tone=(0.14, 0.112, 0.084)):
    a = grow(Vector((-L / 2, 0, r * 0.7)), Vector((1, rnd(-0.2, 0.2), 0.02)), L, r, r * 0.25, 6, 0.16, -0.005, False); tw = [a]
    for t in (0.35, 0.55, 0.7, 0.85): c, q, d = a.at(t); s = rnd(0, 1) > 0.5; tw.append(grow(c, d + Vector((0, 1 if s else -1, rnd(0.05, 0.5))) * rnd(0.6, 1), L * rnd(0.2, 0.4), q * 0.6, 0.008, 3, 0.25, -0.04, False))
    return dict(W=[], tw=tw, cards=[], leaf=None, tone=tone, near=True, moss=0.15)
def humps(L, r, n, tone=(0.115, 0.09, 0.066)):   # (roots with no tree in sight: over the ground and under it again)
    out = []
    for i in range(n):
        a = rnd(-0.5, 0.5) + 6.283 * i / n; q = Vector((0, 0, 0)); P, R = [], []; m = 8; l = L * rnd(0.7, 1.1); f = rnd(0, 6)
        for k in range(m + 1): P.append(q + UP * (0.05 * math.sin(f + k * 1.7) + r * 0.9 + 0.05 - 0.24 * (k / m) ** 3)); R.append(lerp(r, r * 0.25, k / m)); a += rnd(-0.45, 0.45); q = q + on(a, 0) * l / m
        out.append(Limb(P, R, False))
    return dict(W=[], tw=out, cards=[], leaf=None, tone=tone, near=True, moss=0.35, sides=6)
BARK = dict(oak=(0.095, 0.072, 0.052), olive=(0.125, 0.108, 0.086), plane=(0.165, 0.152, 0.118), holm=(0.082, 0.066, 0.052), poplar=(0.235, 0.232, 0.205), fig=(0.14, 0.127, 0.108), pome=(0.115, 0.083, 0.058), pine=(0.125, 0.07, 0.043), fir=(0.088, 0.071, 0.058), cypress=(0.1, 0.076, 0.056), dead=(0.165, 0.152, 0.132))
KINDS = {
    'cv_oak0': lambda: broad(13.6, 0.52, 4.2, 5.4, 4.0, ((6, 1), (5, 0.62), (1, 0)), 1.95, 'oak', BARK['oak'], flute=(6, 0.16), lean=0.03),
    'cv_oak1': lambda: broad(15.4, 0.56, 5.0, 5.2, 4.8, ((5, 1), (5, 0.85), (4, 0.5), (1, 0)), 1.85, 'oak', BARK['oak'], flute=(5, 0.16), lean=0.06),
    'cv_oak2': lambda: broad(11.8, 0.54, 3.5, 6.0, 3.8, ((7, 1), (5, 0.6), (1, 0.1)), 1.95, 'oak', BARK['oak'], flute=(6, 0.18), lean=0.1, lr=0.34),
    'cv_olive0': lambda: broad(10.4, 0.8, 2.6, 4.4, 3.7, ((6, 1), (4, 0.6), (1, 0.1)), 1.6, 'olive', BARK['olive'], 1.1, 42, 0.36, (4, 0.3), 0.06, 0.75, rootn=7, top=0.72, wander=0.26, hollow=(0.6, 1.25, 0.8), lump=0.13),
    'cv_olive1': lambda: broad(11.2, 0.88, 2.3, 5.0, 3.7, ((6, 1), (5, 0.62), (1, 0.1)), 1.65, 'olive', BARK['olive'], 1.1, 42, 0.42, (4, 0.32), 0.14, -0.7, rootn=7, top=0.75, wander=0.3, hollow=(3.4, 1.0, 0.75), lump=0.14),
    'cv_olive2': lambda: broad(9.4, 0.7, 2.4, 4.2, 3.7, ((5, 1), (4, 0.55), (1, 0.1)), 1.6, 'olive', BARK['olive'], 1.1, 42, 0.33, (3, 0.34), 0.2, 0.9, top=0.7, wander=0.28, lump=0.13),
    'cv_plane0': lambda: broad(18.4, 0.8, 5.6, 7.0, 4.8, ((6, 1), (6, 0.85), (5, 0.5), (1, 0)), 2.35, 'plane', BARK['plane'], 1.5, 25, 0.42, (4, 0.1), 0.04, tris=1300, reach=1.4),
    'cv_plane1': lambda: broad(16.4, 0.75, 4.4, 7.4, 4.5, ((7, 1), (6, 0.68), (1, 0.1)), 2.45, 'plane', BARK['plane'], 1.5, 25, 0.42, (4, 0.12), 0.1, tris=1300, reach=1.4),
    'cv_plane2': lambda: broad(20.0, 0.84, 6.6, 6.6, 5.4, ((6, 0.95), (6, 0.9), (5, 0.6), (1, 0)), 2.35, 'plane', BARK['plane'], 1.5, 25, 0.4, (5, 0.1), 0.05, tris=1300, reach=1.4),
    'cv_holm0': lambda: broad(13.0, 0.6, 3.2, 5.2, 3.7, ((6, 1), (6, 0.8), (4, 0.42), (1, 0)), 1.75, 'holm', BARK['holm'], 1.05, 42, flute=(5, 0.15), lean=0.06, squash=0.82, under=0.6),
    'cv_holm1': lambda: broad(11.6, 0.56, 2.8, 5.4, 3.7, ((7, 1), (5, 0.62), (1, 0.1)), 1.85, 'holm', BARK['holm'], 1.05, 42, flute=(5, 0.17), lean=0.12, squash=0.8, stems=2, under=0.6),
    'cv_holm2': lambda: broad(14.6, 0.62, 4.0, 5.0, 3.9, ((6, 1), (6, 0.9), (5, 0.55), (1, 0)), 1.75, 'holm', BARK['holm'], 1.05, 42, flute=(6, 0.14), lean=0.04, squash=0.84, under=0.6),
    'cv_poplar0': lambda: broad(13.0, 0.3, 4.4, 2.5, 4.2, ((3, 0.9), (4, 1), (4, 0.9), (3, 0.6), (1, 0)), 1.12, 'poplar', BARK['poplar'], 0.92, 54, 0.15, (3, 0.06), 0.03, squash=1.12, rootn=5, reach=0.6, wander=0.08, tris=750),
    'cv_poplar1': lambda: broad(15.0, 0.33, 5.2, 2.6, 4.8, ((3, 0.85), (4, 1), (4, 0.95), (3, 0.7), (1, 0)), 1.15, 'poplar', BARK['poplar'], 0.92, 54, 0.15, (3, 0.06), 0.05, squash=1.2, rootn=5, reach=0.6, wander=0.08, tris=750),
    'cv_poplar2': lambda: broad(11.4, 0.28, 3.8, 2.4, 4.0, ((3, 0.9), (4, 1), (3, 0.7), (1, 0)), 1.12, 'poplar', BARK['poplar'], 0.92, 54, 0.15, (3, 0.06), 0.09, squash=1.1, rootn=5, reach=0.6, wander=0.1, tris=750, stems=2),
    'cv_fig0': lambda: broad(8.4, 0.28, 2.2, 3.7, 3.6, ((5, 1), (4, 0.6), (1, 0.1)), 1.35, 'fig', BARK['fig'], 1.1, 36, 0.19, (3, 0.1), 0.08, squash=0.72, rootn=5, reach=0.7, top=0.7, wander=0.2, tris=850, stems=2),
    'cv_fig1': lambda: broad(9.4, 0.3, 2.6, 4.0, 3.7, ((6, 1), (4, 0.6), (1, 0.1)), 1.4, 'fig', BARK['fig'], 1.1, 36, 0.2, (3, 0.1), 0.1, squash=0.74, rootn=5, reach=0.7, top=0.7, wander=0.2, tris=850, stems=3),
    'cv_pome0': lambda: broad(7.8, 0.2, 2.3, 2.8, 3.6, ((5, 1), (3, 0.6), (1, 0.1)), 1.12, 'pome', BARK['pome'], 0.88, 52, 0.13, (3, 0.14), 0.08, 0.5, squash=0.86, rootn=5, reach=0.55, top=0.7, wander=0.2, tris=750, stems=3),
    'cv_pome1': lambda: broad(7.2, 0.18, 2.0, 2.8, 3.5, ((4, 1), (3, 0.6), (1, 0.1)), 1.15, 'pome', BARK['pome'], 0.88, 52, 0.12, (3, 0.14), 0.14, -0.5, squash=0.82, rootn=5, reach=0.55, top=0.7, wander=0.22, tris=750, stems=2),
    'cv_pine0': lambda: pine(15.8, 0.36, 6.2, 13, 2.7, 1.05, 46, BARK['pine']),
    'cv_pine1': lambda: pine(18.0, 0.4, 8.0, 13, 2.8, 1.05, 46, BARK['pine'], lean=0.07),
    'cv_pine2': lambda: pine(13.6, 0.34, 4.8, 12, 3.0, 1.05, 46, BARK['pine'], lean=0.13, flat=0.38, clump=1.35),
    'cv_fir0': lambda: fir(16.5, 0.34, 4.6, 105, 3.0, BARK['fir']),
    'cv_fir1': lambda: fir(19.5, 0.38, 5.0, 122, 3.2, BARK['fir']),
    'cv_fir2': lambda: fir(13.5, 0.29, 4.4, 88, 2.7, BARK['fir']),
    'cv_cypress0': lambda: cypress(15.5, 0.3, 3.9, 1.25, 1.5, BARK['cypress']),
    'cv_cypress1': lambda: cypress(18.5, 0.33, 4.2, 1.35, 1.6, BARK['cypress']),
    'cv_cypress2': lambda: cypress(13.0, 0.28, 3.8, 1.2, 1.45, BARK['cypress']),
    'cv_dead0': lambda: dead(9.0, 0.34, 5, 2.5, BARK['dead']),
    'cv_dead1': lambda: dead(10.5, 0.36, 6, 2.6, BARK['dead'], broken=False),
    'cv_snag0': lambda: dead(6.6, 0.38, 4, 2.0, BARK['dead'], lean=0.16),
    'cv_myrtle0': lambda: shrub(1.5, 1.05, 'myrtle', 0.55, 247, 0.55, 8), 'cv_myrtle1': lambda: shrub(1.8, 0.95, 'myrtle', 0.55, 247, 0.55, 9),
    'cv_sumach0': lambda: shrub(1.35, 1.0, 'sumach', 0.6, 208, 0.5, 7, stems=7), 'cv_sumach1': lambda: shrub(1.6, 1.1, 'sumach', 0.6, 208, 0.55, 8, stems=7),
    'cv_broom0': lambda: broomy(1.6, 1.0), 'cv_broom1': lambda: broomy(1.35, 0.9),
    'cv_bush0': lambda: shrub(0.95, 0.85, 'laurel', 0.5, 273, 0.45, 6), 'cv_bush1': lambda: shrub(1.2, 1.0, 'laurel', 0.5, 273, 0.5, 8), 'cv_bush2': lambda: shrub(0.7, 0.75, 'holm', 0.45, 299, 0.38, 6), 'cv_bush3': lambda: shrub(0.85, 1.05, 'holm', 0.45, 299, 0.42, 8, squash=0.75),
    'cv_fern0': lambda: ferny(0.95, 11), 'cv_fern1': lambda: ferny(0.75, 9),
    'cv_snag1': lambda: dead(5.6, 0.42, 3, 1.8, BARK['dead'], lean=0.1),
    # (what lies on the forest floor comes last: a kind's dice go by its place in this list)
    'cv_log0': lambda: windfall(4.3, 0.36, True), 'cv_log1': lambda: windfall(3.6, 0.3, moss=0.75, stubs=5), 'cv_log2': lambda: windfall(2.8, 0.42, moss=0.8, stubs=2), 'cv_log3': lambda: windfall(5.4, 0.38, True, moss=0.5, stubs=6),
    'cv_stump0': lambda: oldstump(0.78, 0.42), 'cv_stump1': lambda: oldstump(1.15, 0.34, 0.45), 'cv_stump2': lambda: oldstump(0.66, 0.48, 0.8), 'cv_stump3': lambda: oldstump(0.92, 0.25, 0.4), 'cv_stump4': lambda: oldstump(1.5, 0.3, 0.55),
    'cv_branch0': lambda: bough(1.8, 0.05), 'cv_branch1': lambda: bough(1.4, 0.06), 'cv_branch2': lambda: bough(1.05, 0.04),
    'cv_roots0': lambda: humps(1.6, 0.08, 2), 'cv_roots1': lambda: humps(1.5, 0.1, 3), 'cv_roots2': lambda: humps(1.9, 0.11, 3),
    'cv_drift0': lambda: windfall(2.2, 0.15, False, (0.24, 0.225, 0.195), 0, 4, 0.13, 240, 0.9, 0.05), 'cv_drift1': lambda: windfall(2.7, 0.17, True, (0.225, 0.208, 0.178), 0, 5, 0.16, 300, 0.8, 0.05), 'cv_drift2': lambda: windfall(1.4, 0.13, False, (0.25, 0.235, 0.205), 0, 3, 0.12, 190, 1.0, 0.05),
    'cv_titan0': lambda: giant(17.6, 0.5, 11.6, 3.9, ((6, 1), (6, 0.8), (4, 0.42), (1, 0)), 1.5), 'cv_titan1': lambda: giant(19.0, 0.54, 12.6, 3.7, ((5, 1), (6, 0.88), (5, 0.55), (1, 0)), 1.5, lean=0.035), 'cv_titan2': lambda: giant(16.6, 0.47, 10.8, 4.1, ((7, 1), (5, 0.62), (1, 0.1)), 1.6, lean=0.01),
    # (the sanctuaries' cypresses, planted and clipped by the priests: in leaf nearly to the ground)
    'cv_spire0': lambda: cypress(11.0, 0.2, 0.75, 1.02, 1.05, BARK['cypress']), 'cv_spire1': lambda: cypress(12.2, 0.21, 0.7, 0.95, 1.05, BARK['cypress']),
}
def wings_mesh(name, W, leaf, n=1, k=1, seg=4):   # (the fir's: every nth bough, both its wings, grown k about its stem)
    me = bpy.data.meshes.new(name); V, F, U, N, Cc = [], [], [], [], []
    for i, (p0, p1, q0, q1, u0, u1, s, pic, nn, L, hue) in enumerate(W):
        if (i // seg) % n: continue
        a, b = p0 + (q0 - p0) * k, p1 + (q1 - p1) * k; j = len(V); x, y = (pic % 2) * 0.5, 0.5 - (pic // 2) * 0.5; uu = lambda t, v: (x + 0.004 + 0.492 * t, y + 0.25 + v * 0.246)
        V += [p0, p1, b, a] if s > 0 else [p1, p0, a, b]; U += [uu(u0, 0), uu(u1, 0), uu(u1, s), uu(u0, s)] if s > 0 else [uu(u1, 0), uu(u0, 0), uu(u0, s), uu(u1, s)]; F.append((j, j + 1, j + 2, j + 3)); N += [nn] * 4
        dark = [0.6 if u0 == 0 else 0.92, 0.92 if u0 == 0 else 1.12]; c = [dark[0], dark[1], dark[1], dark[0]] if s > 0 else [dark[1], dark[0], dark[0], dark[1]]; Cc += [(clamp(L * q * (1 + hue * 0.05)), clamp(L * q), clamp(L * q * (1 - hue * 0.06)), 1) for q in c]
    me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap').data
    for i, q in enumerate(U): uv[i].uv = q
    att = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for i, q in enumerate(Cc): att.data[i].color = q
    me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set([tuple(q) for q in N]); me.materials.append(material('tex:cv-' + leaf)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def ends(o, T):   # (the open foot closed again; and an old stump hollowed where its heart has rotted out)
    bm = bmesh.new(); bm.from_mesh(o.data)
    if T.get('pit'):
        h, r = T['pit']
        for v in bm.verts:
            d = math.hypot(v.co.x, v.co.y)
            if v.co.z > h - 0.25 and d < r: v.co.z -= 0.42 * (1 - (d / r) ** 2)
    else: bmesh.ops.holes_fill(bm, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
def lie(o, up):   # (its foot to one side, a little sunk where it has lain for years)
    mid = max(v.co.z for v in o.data.vertices) / 2 - 0.27
    for v in o.data.vertices: x, y, z = v.co; v.co = (z - mid, y, -x + up)
    o.data.update()
def mossy(o, k, seed):
    att = o.data.color_attributes['Color'].data
    for p in o.data.polygons:
        m = clamp((p.normal.z - 0.15) * 1.6) * clamp((noise.noise(p.center * 1.5 + Vector((seed, 0, 0))) + k * 1.3 - 0.45) * 3)
        if m <= 0: continue
        for li in p.loop_indices: c = att[li].color; L = (c[0] + c[1] + c[2]) * 6.5; att[li].color = (lerp(c[0], 0.062 * L, m), lerp(c[1], 0.088 * L, m), lerp(c[2], 0.026 * L, m), 1)
def write(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', use_selection=True, export_vertex_color='ACTIVE', export_animations=False, export_normals=True); n = [sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs]; print('##', name, n)

for i, (name, make) in enumerate(KINDS.items()):
    if os.environ.get('LEAVES') or (ONLY and name not in ONLY): continue
    random.seed(500 + i * 13); bpy.ops.wm.read_factory_settings(use_empty=True); T = make(); W = T['W']
    if W: wood = fuse(W, T['tris'], seed=i, **T['fuse'])
    else: wood = bpy.data.objects.new('wood', bpy.data.meshes.new('wood')); bpy.context.scene.collection.objects.link(wood)   # (a shrub: stems alone)
    if T.get('k'):   # (a giant, grown to its size: its bark and its shade are worked out at that)
        k = T['k']; wood.data.transform(Matrix.Scale(k, 4))
        for l in W + T['tw']: l.p = [p * k for p in l.p]; l.r = [q * k for q in l.r]; l.d = [q * k for q in l.d]; l.under *= k
        for c in T['cards']: c.p = c.p * k; c.x = c.x * k; c.y = c.y * k
    def finish(o, twigs):
        limbs = list(W)
        if twigs:
            bm = bmesh.new(); bm.from_mesh(o.data)
            for l in twigs: tube(bm, l, T.get('sides') or (4 if l.r[0] > 0.03 else 3))
            bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); limbs += twigs
        o.data.materials.clear(); o.data.materials.append(material('plant'))
        if T.get('near') and W: ends(o, T)
        wood_uv(o, limbs, {'plane': 1, 'poplar': 2}.get(T['leaf'], 0)); T.get('lie') and lie(o, T['lie']); wood_paint(o, T['tone'], 0.88 if T.get('near') else 0.62); T.get('moss') and mossy(o, T['moss'], i)
        for p in o.data.polygons: p.use_smooth = False
        return o
    if T.get('near'): write(name, [finish(wood, T['tw'])]); continue
    copies = []
    for tag, ratio, tw in (('_mid', 0.5, T['tw'][::3] if not T.get('wings') else T['tw'][::2]), ('_far', 0.2, [] if W else T['tw'][::3])):
        c = wood.copy(); c.data = wood.data.copy(); bpy.context.scene.collection.objects.link(c); W and mod(c, 'DECIMATE', ratio=ratio); copies.append((tag, finish(c, tw)))
    finish(wood, T['tw']); out = [('', wood)] + copies
    for tag, w in out:
        o = [w]
        if T.get('wings'): o.append(wings_mesh('leaves', T['wings'], T['leaf'], *{'': (1, 1), '_mid': (2, 1.55), '_far': (4, 2.4)}[tag], seg=T.get('seg', 4)))
        elif T['cards']: o.append(cards_mesh('leaves', clear({'': T['cards'], '_mid': thin(T['cards'], 2, 1.36), '_far': thin(T['cards'], 6, 2.1)}[tag], next((3.0 / v for k, v in SMALL.items() if name.startswith('cv_' + k)), -9)), T['leaf']))
        write(name + tag, o)
for k in LEAF:
    if (ONLY and not os.environ.get('LEAVES')) or (os.environ.get('LEAVES', '1') != '1' and k not in os.environ['LEAVES'].split(',')): continue
    leaves(k)
