# The Chimera made to stand beside the Minotaur (the user, 23 Dec 2026: "more low poly, realistic, scary… try to get inspiration
# from the Minotaur… now it looks childish, clownish"). The one before it (chimera4.py) was round, pale, smooth and big-eyed;
# this one is cut, not blown up: every mass of it is a block with hard planes (hull), melted into the next by hardly anything,
# thinned to few triangles, each of them flat and of one colour, as the Minotaur's are, with his dark red-brown hide:
#   the lion    starved and old: ribs, backbone, hip bones and shoulder blades standing out of it, an old wound on its left side
#               down to the ribs; a long hard skull, eyes sunk small under a slanting brow, a torn lip, yellow broken teeth; a mane
#               burnt and matted into points
#   the goat    black, gaunt, out of a torn seam in the lion's back that has healed round it; long ridged horns; eyes a slit
#   the serpent a viper as thick as a tree: rows of keeled plates, broad belly scutes, a wedge of a head, horns over its eyes
# On the bones of the last one, at the same rest (chimera-rig.js moves it as it did):
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/chimera5.py -- assets/models/pack/chimera4.glb assets/models/pack/chimera5.glb [folder for pictures] [parts] [views]
# and the lion's head by itself, for the stand by the offering, beside it (chimeraHead5.glb).
# Lengths are the model's own units; Blender's axes: it looks along -y, z is up, x its left. In a head's own frame s is how far
# ahead, u how high, x across.
import bpy, bmesh, sys, math, random, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from sculpt import Form, hexc, mix, sm, noise, openness

A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[:2]; PIC = A[2] if len(A) > 2 else ''; ONLY = A[3].split(',') if len(A) > 3 and A[3] != 'all' else None
want = lambda k: not ONLY or k in ONLY
random.seed(5); np.random.seed(5); R = random.uniform
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if arm.animation_data: arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update()
for o in list(bpy.data.objects):
    if o is not arm: bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
J = {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
HIDE, SCALE, WET, EYEL, EYEG, EYES = range(6)
C = {k: hexc(v) for k, v in dict(back='241918', flank='3a2724', belly='4a3833', leg='2a1d1b', soot='120d0c', nose='0c0909', face='35241f', muzzle='46342d', mane='17100e', root='0a0706', tip='33221b', burnt='54301c', ash='4d443e',
    goat='17151a', goat2='28242a', grey='4b464a', horn0='15110f', horn1='3a3029', bone='7d6a49', bone0='33261a', raw='4a1310', raw2='2a0b0a', gum='34120f', flesh='511c18', dark='0d0505', scar='4d332c',
    snake='29211e', snake2='3a2f28', zig='100e0e', edge='4d3d2c', plate='54432f', plate2='34281f', lip='43352a', ember='cf4a12', gold='7a6224', venom='a89422', black='020202').items()}
X, Z = Vector((1, 0, 0)), Vector((0, 0, 1)); ar = lambda *v: np.array(v, float)

# ---- blocks: a mass given by its corners, as the planes round it; both sides of the beast at once if it lies across the middle
class Cut(Form):
    def hull(s, pts, both=False, fat=0.0):
        P = [tuple(map(float, p)) for p in pts]; P += [(-p[0], p[1], p[2]) for p in P if both and p[0] != 0]; bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]; bmesh.ops.convex_hull(bm, input=vs); bm.normal_update(); c = np.mean(P, 0); N = {}
        for f in bm.faces:
            n = np.array(f.normal); d = float(n @ np.array(f.verts[0].co)); 
            if n @ c > d: n, d = -n, -d
            N[tuple(np.round(n, 3)) + (round(d, 2),)] = (n, d)
        bm.free(); lo, hi = np.min(P, 0) - 9 - fat, np.max(P, 0) + 9 + fat; q = [slice(max(0, int((lo[i] - s.lo[i]) / s.v)), max(0, int((hi[i] - s.lo[i]) / s.v) + 2)) for i in range(3)]; q = tuple(q); x, y, z = s.x[q], s.y[q], s.z[q]; o = np.full(s.d.shape, 99.0, np.float32); m = np.full(x.shape, -99.0, np.float32)
        for n, d in N.values(): m = np.maximum(m, x * n[0] + y * n[1] + z * n[2] - d)
        o[q] = m - fat; return o

# What the pieces are gathered in: corners and their weights, triangles and their colours
class Pieces:
    def __init__(s): s.V, s.T, s.C, s.W, s.M = [], [], [], [], []
    def put(s, V, T, col, w, mat=HIDE):   # (col: one colour, one for each corner, one for each triangle, or a rule of each triangle's middle and the way it faces)
        V = np.asarray(V, float); T = np.asarray(T, int); 
        if callable(col): a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; n = np.cross(b - a, c - a); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; col = col((a + b + c) / 3, n)
        col = np.asarray(col, float); K = np.broadcast_to(col, (len(T), 3)).copy() if col.ndim == 1 or len(col) == len(T) and len(col) != len(V) else col[T].mean(1)
        s.V.append(V); s.T.append(T); s.C.append(K); s.W.append({b: np.broadcast_to(np.asarray(x, float), (len(V),)).copy() for b, x in w.items()}); s.M.append(np.full(len(T), mat))
B = Pieces()
class After:   # (what is put in while this is open is turned afterwards: a jaw is modelled shut and stands open at rest)
    def __init__(s, f): s.f = f
    def __enter__(s): s.i = len(B.V)
    def __exit__(s, *a): B.V[s.i:] = [s.f(v) for v in B.V[s.i:]]
def rot(V, piv, a): c, s = math.cos(a), math.sin(a); V = np.array(V, float) - piv; return np.stack([V[:, 0], V[:, 1] * c - V[:, 2] * s, V[:, 1] * s + V[:, 2] * c], 1) + piv   # (about the x axis)
def outward(V, T, c):   # (turned to face away from c, or from the line through its own middle)
    a, b, d = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; n = np.cross(b - a, d - a); f = (n * ((a + b + d) / 3 - c)).sum(1) < 0; T = T.copy(); T[f] = T[f][:, ::-1]; return T
def curve(K, n):   # (n + 1 points of a smooth curve through K)
    K = [np.array(k, float) for k in K]; m = len(K) - 1; out = []
    for j in range(n + 1):
        t = j / n * m; i = min(m - 1, int(t)); u = t - i; a, b = K[i], K[i + 1]; p, q = K[max(0, i - 1)], K[min(m, i + 2)]; out.append(((2 * a) + (b - p) * u + (2 * p - 5 * a + 4 * b - q) * u * u + (3 * a - p - 3 * b + q) * u ** 3) * 0.5)
    return np.array(out)
def frame(P, i, up=(0, 0, 1)): d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d = d / (np.linalg.norm(d) + 1e-9); x = np.cross(d, up); n = np.linalg.norm(x); x = x / n if n > 0.05 else ar(1, 0, 0); return d, x, np.cross(x, d)
# a horn, a tooth, a rope: rings of n corners down the points P, rad(i, angle) their width, closed at both ends; w its weights or w(i)
def tube(P, rad, n, col, w, mat, flat=(1, 1), turn=0.0, up=(0, 0, 1), sharp=False):
    V, K, T, WW = [], [], [], []; m = len(P)
    for i in range(m):
        d, x, y = frame(P, i, up)
        for j in range(n): a = turn + j / n * 2 * math.pi; r = rad(i, a); V.append(P[i] + x * math.cos(a) * r * flat[0] + y * math.sin(a) * r * flat[1]); K.append(col(i, a)); WW.append(w(i) if callable(w) else w)
    for i in range(m - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; T += [(a, b, b + n), (a, b + n, a + n)]
    for e in (0, m - 1): T += [(e * n, e * n + j, e * n + j + 1) if e else (0, j + 1, j) for j in range(1, n - 1)]
    V, T = np.array(V), np.array(T); ax = np.repeat(P, n, 0); c = ax[T].mean(1); c[-2 * (n - 2):-(n - 2)] = P[0] + (P[1] - P[0]) * 0.3; c[-(n - 2):] = P[-1] - (P[-1] - P[-2]) * 0.3; names = {k for q in WW for k in q}; B.put(V, outward(V, T, c), np.array(K), {k: np.array([q.get(k, 0) for q in WW]) for k in names}, mat)
def tooth(p, d, L, r, bend, w, n=4, whole=1.0, seg=3, turn=0.6):   # (from p along d, L long, leaning over towards bend at its point; whole under 1: broken off there)
    d = np.array(d, float); d /= np.linalg.norm(d); bend = np.array(bend, float); u = np.linspace(-0.12, 1, seg + 1) * (1 if whole >= 1 else whole); P = np.array([np.array(p) + d * L * t + bend * L * t * t for t in u]); rust = R(0, 0.35)
    tube(P, lambda i, a: r * max(0.07, 1.08 - max(0, u[i])) ** 0.8, n, lambda i, a: mix(mix(C['bone0'], C['gum'], 0.3), mix(C['bone'], C['bone0'], rust), min(1, max(0, u[i]) * 2.2)), w, WET, turn=turn)
# a hank of matted hair: a blade from p along d, falling by droop, L long and W wide, a ridge down its back, bent, burnt at its point
def hank(p, d, L, W, w, c0, c1, droop=0.3, curl=0.0, up=(0, 0, 1), seg=3, thick=0.34, mat=HIDE):
    d = np.array(d, float); d /= np.linalg.norm(d) + 1e-9; u = np.array(up, float); s = np.cross(d, u); n = np.linalg.norm(s); s = s / n if n > 0.05 else ar(1, 0, 0); V, T, K = [], [], []; f = R(-0.25, 0.25)
    for i in range(seg):
        t = i / seg; q = np.array(p) + d * L * t + ar(0, 0, -1) * droop * L * t * t + s * curl * L * t * t; tn = d + ar(0, 0, -2) * droop * t + s * 2 * curl * t; tn /= np.linalg.norm(tn); sd = s - tn * (s @ tn); sd /= np.linalg.norm(sd); o = np.cross(sd, tn); o = o if o @ u > 0 or i else o; wd = W * (0.62, 1.0, 0.72, 0.45)[i] if seg > 2 else W * (0.75, 0.9)[i]
        V += [q - sd * wd * 0.5, q + o * wd * thick + sd * f * wd * 0.5, q + sd * wd * 0.5, q - o * wd * 0.12]
    V.append(np.array(p) + d * L + ar(0, 0, -1) * droop * L + s * curl * L); m = len(V) - 1; V = np.array(V)
    for i in range(seg - 1):
        for a in range(4): b = (a + 1) % 4; T += [(i * 4 + a, i * 4 + b, i * 4 + 4 + b), (i * 4 + a, i * 4 + 4 + b, i * 4 + 4 + a)]; k = mix(c0, c1, ((i + 0.5) / seg) ** 1.4) * (1.12 if a < 2 else 0.6) * (0.85 + 0.3 * random.random()); K += [k, k]
    for a in range(4): T.append(((seg - 1) * 4 + a, (seg - 1) * 4 + (a + 1) % 4, m)); K.append(c1 * (1.12 if a < 2 else 0.6))
    mid = np.concatenate([np.repeat(V[:-1].reshape(seg, 4, 3).mean(1), 4, 0), V[-1:]]); T = np.array(T); B.put(V, outward(V, T, mid[T].mean(1)), np.array(K), w, mat)
# an eye: small, in its socket, looking along out: a facetted ball, lit a little from within, the pupil a slit (tall) or a bar
def eye(c, out, r, w, col, mat, tall=1.0, wide=0.2):
    c = np.array(c, float); o = np.array(out, float); o /= np.linalg.norm(o); x = np.cross((0, 0, 1), o); x /= np.linalg.norm(x); y = np.cross(o, x); V, K, T = [c + o * r], [col], []; n = 8
    for i, th in enumerate((0.55, 1.05, 1.6)):
        for j in range(n): a = j / n * 2 * math.pi; V.append(c + (o * math.cos(th) + (x * math.cos(a) + y * math.sin(a)) * math.sin(th)) * r); K.append(col * (0.7, 0.06, 0.0)[i])
    for j in range(n):
        T.append((0, 1 + j, 1 + (j + 1) % n))
        for i in range(2): a, b = 1 + i * n + j, 1 + i * n + (j + 1) % n; T += [(a, a + n, b + n), (a, b + n, b)]
    B.put(V, outward(np.array(V), np.array(T), c), np.array(K), w, mat); q = []
    for a, b in ((0, 0.95), (wide, 0), (0, -0.95), (-wide, 0)): a, b = (a, b) if tall else (b * 0.8, a); q.append(c + (o * math.sqrt(max(0.05, 1 - math.sin(a) ** 2 - math.sin(b) ** 2)) + x * math.sin(a) + y * math.sin(b)) * r * 1.06)
    V = np.array(q); B.put(V, outward(V, np.array([(0, 1, 2), (0, 2, 3)]), c), C['black'], w, WET)
def smooth(W, T, n):   # (weights eased over the skin)
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); m = len(next(iter(W.values()))); c = np.bincount(E[:, 0], minlength=m) + 1e-9; o = {}
    for k, w in W.items():
        for _ in range(n): w = 0.5 * w + 0.5 * np.bincount(E[:, 0], weights=w[E[:, 1]], minlength=m) / c
        o[k] = w
    return o
rnd = lambda n, a=0.86, b=1.14: np.random.uniform(a, b, n)[:, None]

# ================ the trunk and the legs
FL = [(J[f'Leg_L_F{i}'] * (1, 1, 1) + J[f'Leg_R_F{i}'] * (-1, 1, 1)) / 2 for i in (1, 2, 3, 4, 5)]; HL = [(J[f'Leg_L_B{i}'] + J[f'Leg_R_B{i}'] * (-1, 1, 1)) / 2 for i in ('', 1, 2, 3, 4, 5)]
def trunkW(y):   # (down the back: each bone from its own joint to the next, eased over it)
    K = [('hips', 26), ('spine2', -14), ('spine3', -46), ('spine4', -63), ('neck', -76), ('head', -90)]; W = {k: np.zeros_like(y) for k, _ in K}
    for (a, ya), (b, yb) in zip(K, K[1:]): m = (y <= ya) & (y > yb); t = sm(0.15, 0.85, (ya - y) / (ya - yb)); W[a] = np.where(m, 1 - t, W[a]); W[b] = np.where(m, t, W[b])
    W['hips'] = np.where(y > 26, 1, W['hips']); W['head'] = np.where(y <= -90, 1, W['head']); return W
def seg(P, a, b): q = b - a; t = np.clip(((P - a) @ q) / (q @ q), 0, 1); return np.linalg.norm(P - a - t[:, None] * q, axis=1)
def bodyW(V, T):
    y = V[:, 1]; W = trunkW(y); P = np.concatenate([np.abs(V[:, :1]), V[:, 1:]], 1); x, z = P[:, 0], P[:, 2]; left = V[:, 0] > 0
    for fore, L, nm in ((True, FL, 'F'), (False, HL, 'B')):
        if fore: k = sm(92, 60, z) * sm(12, 25, x) * sm(-14, -26, y) * sm(-90, -76, y); k = np.maximum(k, (z < 54) & (y < -15) & (x > 14))
        else: k = sm(104, 62, z) * sm(8, 22, x) * sm(2, 20, y); k = np.maximum(k, (z < 56) & (y > 10) & (x > 14))
        k = k.astype(float); D = np.stack([seg(P, L[i], L[i + 1]) - r for i, r in zip(range(2), (9, 6))] + [seg(P, L[2], L[-1]) - 5], 1); s = np.exp(-(D - D.min(1, keepdims=True)) * 0.55); s /= s.sum(1, keepdims=True)
        for q in list(W): W[q] = W[q] * (1 - k)
        for i, b in enumerate(('1', '2', '3') if fore else ('', '1', '2')):
            for sd, m in (('L', left), ('R', ~left)): W[f'Leg_{sd}_{nm}{b}'] = k * s[:, i] * m
    return smooth(W, T, 3)
def paw(f, x, y, w, l):   # (broad, the knuckles standing up, the toes apart)
    f.add(f.hull([(x - w * 0.8, y + l * 0.62, 0), (x + w * 0.8, y + l * 0.62, 0), (x - w, y - l * 0.2, 0), (x + w, y - l * 0.2, 0), (x - w * 0.62, y + l * 0.5, 12), (x + w * 0.62, y + l * 0.5, 12), (x - w * 0.86, y - l * 0.35, 9.4), (x + w * 0.86, y - l * 0.35, 9.4), (x - w * 0.8, y - l * 0.7, 3), (x + w * 0.8, y - l * 0.7, 3)]), 1.6)
    for i in range(4): k = abs(i - 1.5); tx = x + (i - 1.5) * w * 0.53; ty = y - l * 0.84 + k * 2.2; h = 2.7; f.add(f.hull([(tx - h, ty + 8, 1), (tx + h, ty + 8, 1), (tx - h * 0.8, ty + 7, 9.8), (tx + h * 0.8, ty + 7, 9.8), (tx - h, ty - 1, 0.4), (tx + h, ty - 1, 0.4), (tx - h * 0.75, ty - 1.4, 9.8), (tx + h * 0.75, ty - 1.4, 9.8), (tx - h * 0.8, ty - 6.4, 2.4), (tx + h * 0.8, ty - 6.4, 2.4), (tx, ty - 6, 6.6)]), 0.5)
def legs(f):
    a, b, c, d, e = FL
    # (fore: the arm a slab of old muscle, the elbow a knob behind it, the forearm two bones and their tendons, the wrist thick)
    f.add(f.hull([(17, -40, 98), (30, -38, 92), (34, -56, 90), (22, -66, 88), (28, -30, 66), (37, -36, 58), (41, -50, 58), (36, -58, 60), (29, -56, 56), (30, -36, 50)]), 4)
    f.add(f.hull([b + (-5.5, -6, 6), b + (7, -5, 7), b + (6, 9, 7), b + (-4, 10, 5), b + (0, 12.5, 0), b + (5, 6, -6), b + (-4, 5, -6), b + (5, -7, -5), b + (-5, -7, -5)]), 2.4)
    f.add(f.limb(b + (-1, -2, -2), c + (-1.6, 0, 3), 6.6, 4.5), 2).add(f.limb(b + (3, 3, -2), c + (2.6, 2.6, 2), 4.6, 3.3), 1.4).add(f.limb(b + (1, -7, 0), c + (0.6, -5, 4), 2.6, 1.7), 1.2)
    f.add(f.hull([c + (-6.6, -5, 5), c + (6.6, -5, 5), c + (7.4, 2, 1), c + (-7.4, 2, 1), c + (0, 7.5, 3), c + (-6, -8, -3), c + (6.4, -8, -3), c + (5, 4, -8), c + (-5, 4, -8)]), 1.6).add(f.hull([c + (-6.4, -5, 0), c + (6.4, -5, 0), c + (-5, 4, -1), c + (5, 4, -1), (32, -66, 7), (47, -66, 7), (33, -56, 3), (46, -56, 3)]), 1.6); paw(f, 39.8, -62, 11.6, 14.5)
    a, b, c, d, e, g = HL
    # (hind: the haunch hollowed under the point of the hip, the knee, the shank all string and bone, the heel sharp)
    f.add(f.hull([(12, 30, 112), (19, 50, 108), (14, 60, 98), (30, 26, 92), (35, 40, 88), (32, 54, 82), (24, 60, 78), (38, 26, 62), (41, 36, 56), (36, 50, 58), (28, 28, 62), (28, 46, 56)]), 5).add(f.hull([b + (-6, -9, 8), b + (5, -10, 7), b + (7, 0, 8), b + (-6, 4, 6), b + (4, -10.5, -4), b + (-4, -10, -4), b + (5, 4, -9), b + (-4, 4, -9)]), 2.4)
    f.add(f.limb(b + (0, -2, -3), c + (0, -3, 3), 6.6, 3.5), 2.4).add(f.hull([b + (-3, 6, 4), b + (5, 6, 4), b + (6, 15, -4), b + (-3, 15, -4), c + (0, 1, 10), c + (3, 0, 9)]), 1.8).add(f.limb((37.5, 56, 50), c + (0, 6.5, 4), 1.9, 2.1), 0.8)
    f.add(f.hull([c + (-4.5, -3, 4), c + (4.5, -3, 4), c + (-3, 9.5, 5), c + (3, 9.5, 5), c + (-4.6, 7, -4), c + (4.6, 7, -4), c + (-4.6, -4, -4), c + (4.6, -4, -4)]), 1).add(f.limb(c + (0, 1, -2), d + (0.6, -2, 0), 4.8, 5.2), 1.6).add(f.limb(c + (0, 6, -3), d + (0, 4, 1), 2, 2.2), 0.8); f.add(f.hull([d + (-6, -5, 2), d + (6, -5, 2), d + (-5, 4, 0), d + (5, 4, 0), (35, 46, 7), (52, 46, 7), (36, 56, 3), (51, 56, 3)]), 1.6); paw(f, 43.4, 48, 10.6, 13)
SPN = [(-66, 118, 5), (-58, 123, 7), (-50, 126, 8.5), (-42, 127.5, 9), (-34, 126.5, 8), (-26, 124, 6), (18, 118.5, 6.5), (25, 119.5, 7), (32, 120, 7), (39, 118.5, 6.5), (46, 115.5, 6), (53, 111.5, 5.4), (60, 106.5, 4.8), (67, 101, 4)]   # (the knobs of its backbone: y, height, how far each stands out)
def ribs():   # (each a hoop from the backbone round and down to the breastbone: how far back, how wide)
    for i in range(7): y = -32 + i * 6.3; k = (1, 1.02, 1.03, 1.02, 0.98, 0.92, 0.82)[i]; yield i, [(5, y - 1, 117), (17 * k, y + 1.5, 111), (24.4 * k, y + 4, 98), (24.8 * k, y + 5, 84 + i * 0.8), (19 * k, y + 2.4 + i * 0.5, 69 + i * 2.2), (8, y - 5 + i * 0.6, 60 + i * 3.2)]
WOUND = lambda x, y, z: ((y - 0) / 14) ** 2 + ((z - 92 + y * 0.3) / 11) ** 2   # (its old wound, on the left)
def trunk():
    f = Cut((0, -104, 0), (60, 86, 150), 0.9)
    f.add(f.ball((0, -26, 91), (21.5, 41, 29))).add(f.hull([(0, -74, 70), (0, -58, 58), (0, -16, 58), (0, 4, 66), (9, -66, 74), (9, -52, 64), (9, -16, 64), (12, -40, 78)], True), 5)                            # (the barrel of its ribs, the keel of its breast)
    f.add(f.ball((0, 14, 105), (13.5, 30, 13.5)), 8).add(f.hull([(0, 14, 121), (0, 62, 108), (7, 16, 119), (16.5, 25, 121), (20, 32, 117), (20, 38, 104), (12, 60, 104), (14, 60, 90), (0, 66, 92), (12, 30, 90), (0, 30, 90)], True), 4)   # (drawn up behind them to nothing; the pelvis)
    f.add(f.limb((0, -60, 112), (0, 40, 113), 8.5, 8), 5).add(f.hull([(15, 21, 122), (20, 24, 122.5), (23, 32, 117), (17, 34, 114), (14, 28, 116)]), 1.5)                                                 # (the backbone, the points of the hips)
    f.add(f.limb((0, -48, 98), (0, -93, 88), 21, 14.5, flat=(0.86, 1, 1)), 6).add(f.hull([(9, -52, 126.5), (14, -34, 124), (18, -30, 114), (28, -36, 96), (31, -50, 86), (27, -62, 88), (17, -62, 112)]), 1.6).add(f.limb((13, -44, 125), (32, -53, 86), 2.6, 3.0), 1.0)   # (the neck; the shoulder blade and the ridge down it)
    f.add(f.hull([(24, -58, 92), (35, -56, 90), (36, -64, 82), (26, -70, 82), (30, -58, 72), (22, -66, 72)]), 2.5); legs(f)
    for i, P in ribs(): f.add(f.chain([ar(*p) for p in P], [1.6, 2.1, 2.3, 2.3, 2.0, 1.5]), 1.5)
    for y, z, h in SPN: f.add(f.hull([(0, y - 4, z - 6), (0, y + 4.5, z - 6), (3.4, y - 2.6, z - 6), (3.4, y + 3.4, z - 6), (1.5, y - 1.6, z + h * 0.42), (1.5, y + 2.6, z + h * 0.5), (0, y - 2, z + h * 0.5), (0, y + 3, z + h * 0.6)], True), 0.9)
    f.add(f.limb((0, 54, 97), J['tail2'] * (0, 1, 1), 17, 13.8), 6).add(f.limb(J['tail2'] * (0, 1, 1), J['tail3'] * (0, 1, 1), 13.8, 12.4), 4)
    f.cut(f.ball((27, 16, 88), (11, 12, 15)), 5).cut(f.hull([(19, 34, 101), (34, 36, 100), (22, 48, 98), (36, 48, 94), (28, 42, 86), (26, 36, 90), (36, 40, 88)]), 5)   # (the hollows of its flank and its haunch)
    # (the goat's root: the lion's hide risen round it in a torn collar)
    f.add(f.hull([(0, -20, 122), (0, 16, 121), (13, -14, 120), (15, 0, 119), (12, 12, 119), (0, -14, 130), (0, 9, 130), (8.5, -8, 130), (9, 4, 130), (12, -2, 126)], True), 3)
    f.push((noise(f.x * 0.16 + 5, f.y * 0.16, f.z * 0.16) - 0.5) * 1.5); f.keep(-(f.z - 0.3)); V, T = f.skin(5600); W = bodyW(V, T)
    def paint(P, N):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; n1 = noise(P[:, 0] * 0.07 + 9, y * 0.07, z * 0.07); k = np.clip((z - 66) / 62, 0, 1); K = mix(C['belly'][None], C['flank'][None], sm(0.0, 0.35, k)[:, None]); K = mix(K, C['back'], (sm(0.45, 0.95, k + (n1 - 0.5) * 0.5) * (z > 58))[:, None]); K = mix(K, C['leg'], sm(62, 46, z)[:, None]); K = mix(K, C['soot'], (sm(34, 8, z) * 0.8)[:, None])
        K = mix(K, C['mane'], (sm(-24, -44, y + (n1 - 0.5) * 20) * sm(60, 72, z) * 0.9)[:, None]); K = mix(K, C['snake'], sm(58, 74, y + (n1 - 0.5) * 14)[:, None])
        d = np.min([seg(np.concatenate([x[:, None], P[:, 1:]], 1), ar(*a), ar(*b)) for i, Q in ribs() for a, b in zip(Q[1:-1], Q[2:])], 0); on = sm(-34, -24, y) * sm(24, 14, y) * sm(62, 70, z) * (x > 8); K = K * mix(1, 1.45, sm(3.4, 2.0, d) * on)[:, None] * mix(1, 0.6, sm(2.8, 4.2, d) * on)[:, None]
        w = (P[:, 0] > 8) & (WOUND(P[:, 0], y, z + (n1 - 0.5) * 9) < 1); K = np.where(w[:, None], np.where((d < 2.7)[:, None], C['bone'] * 0.72, np.where((n1 > 0.5)[:, None], C['raw'], C['raw2'])), K); rim = (P[:, 0] > 8) & ~w & (WOUND(P[:, 0], y, z + (n1 - 0.5) * 9) < 1.7); K = np.where(rim[:, None], mix(K, C['raw2'], 0.75), K)
        q = np.hypot(x, (y + 2) * 0.8); K = np.where(((z > 121.5) & (q < 15.5))[:, None], np.where((n1 + rnd(len(P), -0.2, 0.2)[:, 0] > 0.5)[:, None], C['raw'] * 0.8, C['raw2']), K); return K * rnd(len(P), 0.8, 1.2)
    B.put(V, T, paint, W, HIDE); return V, T, W
def claws():
    for sd in (-1, 1):
        for x, y, w, l, nm in ((39.8, -62, 11.6, 14.5, 'F3'), (43.4, 48, 10.6, 13, 'B2')):
            for i in range(4): k = abs(i - 1.5); tx = x + (i - 1.5) * w * 0.53; ty = y - l * 0.84 + k * 2.2 - 5.2; P = curve([(sd * tx, ty + 2, 6.0), (sd * tx, ty - 4.5, 7.6), (sd * (tx + (i - 1.5) * 0.5), ty - 9.5, 4.8), (sd * (tx + (i - 1.5) * 0.7), ty - 11.6, 0.3)], 4); tube(P, lambda i, a: (2.2, 2.1, 1.7, 1.0, 0.15)[i], 4, lambda i, a: mix(C['nose'], C['horn1'], i / 5), {f"Leg_{'L' if sd > 0 else 'R'}_{nm}": 1}, WET, (0.7, 1.25), 0.78)

# ================ the lion's head. s ahead of (y -84), u over (z 86); its muzzle short and broad (su, hw: drawn in by a sixth past the eyes)
HY, HZ = -84.0, 86.0; su = lambda s: np.where(s > 25, 25 + (s - 25) / 0.84, s); hw = lambda s, u, x=0: ar(x, HY - (25 + (s - 25) * 0.84 if s > 25 else s), HZ + u); H1, M1 = {'head': 1}, {'mouth': 1}; HP = J['mouth'] * (0, 1, 1)
lipL = lambda s: -6.6 - 2.4 * sm(33, 45, s) + 2.6 * sm(26, 11, s) + 1.3 * np.exp(-((s - 35) / 4) ** 2) - 1.2 * np.exp(-((s - 25) / 5) ** 2)   # (its lip: hung at the front, dragged up over the teeth behind the long ones)
LH = lambda f: (lambda pts, both=False, fat=0.0: f.hull([hw(*p) for p in pts], both, fat))
def lion():
    f = Cut((0, -142, 56), (26, -66, 118), 0.55); s, u, x = su(HY - f.y), f.z - HZ, f.x; h = LH(f); l = lambda p, q, a, e, **k: f.limb(hw(*p), hw(*q), a, e, **k); b = lambda c, r: f.ball(hw(*c), (r[2], r[0], r[1]))
    f.add(l((-18, 2, 0), (0, 1, 0), 16, 14)).add(h([(-7, 14, 4), (-8, 4, 10), (-7, -8, 9), (8, 15.5, 3.6), (15, 13.4, 4.4), (8, 8, 10.5), (16, 5, 10), (12, -5, 10), (4, -10, 9)], True), 3)                 # (neck, skull)
    f.add(h([(16, 13.4, 4.4), (18, 10, 7.6), (47.5, 5.4, 5.0), (48, 0, 6.2), (24, 0, 7.8), (18, 3, 9), (30, 8.6, 4.4)], True), 1.2)                                                                          # (the long flat bridge of its nose)
    f.add(h([(28, 2.4, 7.6), (46.5, 2.4, 7), (50.4, -1.6, 6), (51.4, -6.6, 5.4), (49, -10, 6.6), (42, -10.4, 9.6), (33, -8.4, 10.4), (27, -5, 9.6), (30, 0, 9.4), (42, -2, 9.8)], True), 1.0)                       # (the muzzle, square)
    f.add(h([(45, 6.2, 4.6), (51.2, 5.0, 4.8), (52.8, 1.6, 2.8), (51.6, -1.8, 0.8), (46, 1.2, 6.0), (50.4, 2.4, 5.8)], True), 0.5)                                                                             # (the nose)
    f.add(h([(31.5, 5.8, 1.6), (30.5, 9.4, 2.0), (25, 12.8, 3.6), (15, 17.6, 10.5), (12.5, 13.4, 15.4), (18.4, 9.9, 14.8), (29.6, 4.7, 6.6), (24.4, 7.3, 12.8)]), 0.5)                                         # (the brow: a shelf that slants down to the nose)
    f.add(h([(27.5, -0.6, 8.6), (26, -4, 8.8), (20, 2.2, 12.6), (12, 3.6, 15.4), (3, 3, 15), (2, -1.6, 14.4), (12, -2.2, 14.8), (20, -3, 12)]), 0.8)                                                          # (the arch of the cheekbone)
    f.add(h([(16, -3, 10), (15, -9, 9), (7, -3, 12.4), (0, -4, 11), (-2, -13, 9), (6, -14, 10), (11, -12, 9)]), 1.2).add(h([(30, -2, 8.8), (12, -2, 11.6), (30, -8, 8.4), (12, -9, 10.8), (12, -3, 7), (30, -3, 6)]), 1.0)                                                                                        # (what is left of the muscle of its jaw)
    f.cut(h([(25.6, 4.6, 6.6), (25.2, 2.0, 7.6), (18.6, 3.2, 11), (18.4, 7.2, 10.4), (27, 6.4, 12), (22, 2.2, 16), (18, 8, 16), (24, 7.4, 15)]), 0.5)                                                               # (the socket of its eye)
    f.cut(h([(12, 12, 11.4), (2, 13, 10.6), (12, 5.6, 14), (2, 5.4, 13.6), (8, 9, 9), (7, 12, 20), (7, 5, 20)]), 1.6).cut(h([(29, -0.8, 9.2), (18, -3.6, 12), (28, -4, 10.8), (17, -7, 11.6), (25, -2.6, 16), (20, -6, 16)]), 1.6)   # (the hollows of its temple and under its cheekbone)
    f.cut(l((46, 8.2, 0), (20, 14.8, 0), 0.9, 1.3), 2).cut(h([(53, 3.0, 1.2), (53, 1.4, 1.5), (49.8, 2.2, 5.4), (50.4, 0.2, 4.4), (49.5, 1.8, 2)]), 0.3).cut(l((53.5, -0.4, 0), (50.6, -10, 0), 0.8, 0.7), 0.5)     # (the furrow of its brow, the nostrils, the split of the lip)
    # (the snarl: hard folds running back and up from the lip)
    t = (s * 0.55 + u * 0.95) * 0.30; saw = np.abs(t - np.floor(t) - 0.5) * 2; f.push((saw - 0.45) * 1.7 * sm(26, 31, s) * sm(48, 43, s) * sm(2.4, 4.4, x) * sm(-7.4, -4, u) * sm(6, 3, u)); t = s * 0.30; saw = np.abs(t - np.floor(t) - 0.5) * 2; f.push((saw - 0.5) * 0.9 * sm(28, 31, s) * sm(43, 40, s) * sm(4.4, 3, x) * (u > 2))
    f.cut(np.maximum((u - lipL(s)) * 0.95, 11 - s), 0.3).cut(b((30, -8.2, 0), (19.5, 4.4, 6.2)), 0.6); V, T = f.skin(2500)
    def paint(P, N):
        y, z, ax = su(HY - P[:, 1]), P[:, 2] - HZ, np.abs(P[:, 0]); n = noise(P[:, 0] * 0.25 + 3, y * 0.2, z * 0.25); K = mix(C['face'], C['back'], (sm(4, 14, z + (n - 0.5) * 6))[:, None]); K = mix(K, C['muzzle'], (sm(27, 33, y) * sm(44, 38, y) * (z > 3) * 0.8)[:, None]); K = mix(K, C['soot'], (sm(-3.5, -8, z) * sm(24, 32, y) * 0.75)[:, None]); K = mix(K, C['mane'], (sm(9, -2, y + n * 5))[:, None])
        K = mix(K, C['soot'], np.clip(np.exp(-(((y - 22.5) / 7) ** 2 + ((z - 4) / 4.6) ** 2 + ((ax - 9) / 6) ** 2)) * 1.5, 0, 1)[:, None]); tear = np.exp(-(((ax - 6.2 + (y - 30) * 0.12) / 1.3) ** 2)) * sm(24, 28, y) * sm(44, 38, y) * (z > 0); K = mix(K, C['soot'], (tear * 0.7)[:, None]); K = np.where(((y > 45.6) & (z > -1.0) & (ax < 5.4))[:, None], C['nose'], K)
        cut = np.abs((P[:, 0] - 6.5) * 0.9 - (y - 27) * 0.35); K = np.where(((P[:, 0] > 1) & (cut < 0.9) & (y > 14) & (y < 44) & (z > 1))[:, None], C['scar'], K)   # (an old cut down over its left eye)
        ridge = (y > 12) & (y < 31) & (ax > 2) & ((z > 9) & (N[:, 2] > 0.2) | (z > 0) & (z < 4) & (ax > 11.4)); K = np.where(ridge[:, None], C['muzzle'] * 1.15, K)   # (the shelf of its brow and the arch of its cheek catch the light over the dark of the socket)
        lip = (z < lipL(y) + 1.6) & (y > 10); K = np.where(lip[:, None], C['nose'], K); blood = lip & (n > 0.52) & (y > 26); K = np.where(blood[:, None], C['raw'] * 0.8, K); inn = (y > 10.5) & (N[:, 2] < -0.1) & (ax < 7.2) & (z > lipL(y) - 1) & (z < 2); K = np.where(inn[:, None], np.where((np.sin(y * 1.5) > 0)[:, None], C['gum'], C['dark']), K); return K * rnd(len(P), 0.82, 1.18)
    B.put(V, T, paint, H1, HIDE)
    for sd in (-1, 1): eye(hw(22.2, 4.5, sd * 8.5), (sd * 0.62, -1, -0.12), 1.4, H1, C['ember'] * (1 if sd < 0 else 0.6), EYEL, 1, 0.26)
    # (its ears laid back flat, ragged; the left one torn half off)
    for sd in (-1, 1):
        k = 0.62 if sd > 0 else 1; E = [hw(6, 13.5, sd * 10), hw(-1, 14.5, sd * 13.5), hw(-9 * k, 20 * (0.75 + 0.25 * k), sd * 17), hw(-3 * k, 20.5 * (0.7 + 0.3 * k), sd * 13), hw(1, 18, sd * 9.5), hw(-1, 13.5, sd * 9)]; V = np.array(E + [hw(0, 15.2, sd * 12.4)]); T = np.array([(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 0, 6), (0, 5, 1), (1, 5, 2), (2, 5, 3), (3, 5, 4), (4, 5, 0)]); K = np.array([C['raw2']] * 5 + [C['back']] * 5); B.put(V, outward(V, T, V[:6].mean(0) + (0, 0.6, 0)), K, H1, HIDE)
    # (its teeth: long canines, the right lower one broken; small ones between, some gone; the shearing ones behind)
    for sd in (-1, 1):
        tooth(hw(43.4, -7.6, sd * 6.8), (sd * 0.14, -0.1, -1), 13.5, 2.1, (0, 0.2, 0), H1, 5, seg=4)
        for i in range(3):
            if (sd, i) != (1, 1): tooth(hw(48 - i * 0.9, -8.2, sd * (0.9 + i * 1.5)), (0, -0.12, -1), R(2.4, 3.2) + i * 0.7, 0.85, (0, 0.1, 0), H1, 4, seg=2)
        for i in range(4): tooth(hw(36.5 - i * 4.6, lipL(36.5 - i * 4.6) + 0.8, sd * (7.0 + i * 0.7)), (0, 0, -1), 2.8 + (i == 2) * 1.8, 1.5, (0, 0.12, 0), H1, 4, seg=2)
    op = lambda V: rot(V, HP, 0.42)
    with After(op):
        f = Cut((0, -142, 46), (24, -74, 92), 0.55); s, u, x = su(HY - f.y), f.z - HZ, f.x; h = LH(f); b = lambda c, r: f.ball(hw(*c), (r[2], r[0], r[1]))
        f.add(h([(48.4, -9.6, 4.8), (50, -13, 4.2), (47.4, -20.6, 4.2), (41, -22.6, 5), (38, -11, 7.2), (36, -21, 6.2), (47, -14, 6)], True)).add(h([(44, -10.5, 6), (44, -17.5, 4.6), (4, -7, 12), (5, -17.5, 8.4), (8, -4, 12), (20, -18.6, 7), (20, -9, 10)]), 1).add(h([(42, -13, 4), (42, -20, 4), (10, -12, 9), (10, -17, 8)], True), 1)
        f.keep(u - (lipL(s) - 0.5), 0.4).cut(b((28, -9.4, 0), (17, 4.6, 5.8)), 0.6); V, T = f.skin(800)
        def paint(P, N):
            y, z, ax = su(HY - P[:, 1]), P[:, 2] - HZ, np.abs(P[:, 0]); n = noise(P[:, 0] * 0.25 + 3, y * 0.2, z * 0.25); K = mix(C['muzzle'] * 0.8, C['mane'], sm(34, 16, y + n * 6)[:, None]); K = np.where(((z > lipL(y) - 2.2))[:, None], np.where((n > 0.55)[:, None], C['raw'] * 0.7, C['nose']), K); inn = (N[:, 2] > 0.2) & (ax < 6.4) & (z < lipL(y) - 0.9); K = np.where(inn[:, None], C['gum'], K); return K * rnd(len(P), 0.82, 1.18)
        B.put(V, T, paint, M1, HIDE)
        for sd in (-1, 1):
            tooth(hw(46.4, -10.6, sd * 4.9), (sd * 0.16, -0.14, 1), 10, 1.8, (0, 0.16, 0), M1, 5, 1 if sd > 0 else 0.5, 4)
            for i in range(3):
                if (sd, i) != (-1, 0): tooth(hw(47.8 - i * 0.5, -10.6, sd * (0.7 + i * 1.1)), (0, -0.1, 1), R(1.7, 2.4), 0.7, (0, 0.05, 0), M1, 4, seg=2)
            for i in range(4): tooth(hw(36 - i * 4.6, lipL(36 - i * 4.6) - 1.4, sd * (5.9 + i * 0.8)), (0, 0, 1), 2.4 + (i == 2) * 1.0, 1.4, (0, 0.1, 0), M1, 4, seg=2)
        for i in range(11): a = (i / 10 - 0.5) * 2; q = hw(43 - abs(a) * 19, -19.4 + abs(a) * 3, a * 7.6); hank(q, (a * 0.35, 0.35 + R(-0.15, 0.15), -1), R(11, 19) * (1.15 - 0.3 * abs(a)), R(4, 6), M1, C['root'], mix(C['tip'], C['burnt'], random.random() ** 2 * 0.7), 0.1, R(-0.25, 0.25), (0, -1, 0))   # (the tuft of its chin)
        # (its tongue, on the pack's own bones)
        tn = ['tongue', 'tongue2', 'tongue3', 'tongue4', 'tongue5', 'tongue6']; P = np.array([hw(q, -11.4 + 1.3 * math.sin((q - 12) / 30 * math.pi), 0) for q in np.linspace(13, 42, 7)]); tw = lambda i: {'mouth': 1} if i < 2 else {tn[min(5, i - 1)]: 0.6, 'mouth': 0.4}
        tube(P, lambda i, a: 4.4 * (1.04 - (i / 7) ** 3), 6, lambda i, a: C['flesh'] * (0.55 + 0.35 * abs(math.cos(a))), tw, WET, (1, 0.34))
    gape(lambda k: hw(10.6 + k * 4.5, lipL(10.6 + k * 4.5) + 0.3, 10.2 - k * 0.7), lambda k: op(hw(10.6 + k * 4.5, lipL(10.6 + k * 4.5) - 0.8, 10.2 - k * 0.7)[None])[0], 'head', 'mouth')
# the skin of a gape, from the one lip to the other at the back of the mouth: it stretches as the jaw opens
def gape(U, L, a, b):
    for sd in (-1, 1):
        for inn in (0, 1):
            V, T, wa = [], [], []
            for j in range(4):
                t = j / 3; pull = 1 - 0.75 * math.sin(t * math.pi)
                for i in range(3): k = i / 2 * pull; p = mix(U(k), L(k), t) * 1.0; p[0] -= inn * 0.5 + 0.8 * math.sin(t * math.pi); V.append((p[0] * sd, p[1], p[2])); wa.append(1 - t)
            for j in range(3):
                for i in range(2): q = j * 3 + i; T += [(q, q + 1, q + 4), (q, q + 4, q + 3)]
            V = np.array(V); T = np.array(T); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]).sum(0)[0] * sd; T = T if (n > 0) != bool(inn) else T[:, ::-1]; wa = np.array(wa); B.put(V, T, C['raw2'] if inn else C['soot'], {a: wa, b: 1 - wa}, WET)

# ================ hair: the mane, matted and burnt into points, in layers from the brow back over the shoulders and down its breast
def mane(bv, bt, bw):
    P = np.concatenate(B.V[:HEADS[-1] + 1]); n = np.cumsum([0] + [len(v) for v in B.V[:HEADS[-1] + 1]]); T = np.concatenate([t + k for t, k in zip(B.T[:HEADS[-1] + 1], n)]); t = BVHTree.FromPolygons([Vector(p) for p in P], T.tolist()); nm = list(bw); M = np.stack([bw[k] for k in nm], 1)
    def w0(p):   # (the hide's own weights where it is planted, of the trunk's bones only: a leg going under it takes no hair with it)
        w = {k: v for k, v in zip(nm, M[np.argmin(((bv - np.array(p)) ** 2).sum(1))]) if v > 0.03}; leg = sum(v for k, v in w.items() if k.startswith('Leg_')); w = {k: v for k, v in w.items() if not k.startswith('Leg_')}; b = 'spine3' if p[1] < -20 else 'hips'; w[b] = w.get(b, 0) + leg; return w
    tips = lambda: mix(C['tip'], C['burnt'], (random.random() < 0.22) * R(0.3, 0.9)) if random.random() > 0.1 else C['ash'] * 0.8
    rows = [(-97, 91, 24, 2.6, 15), (-91, 91, 30, 1.6, 17), (-82, 91, 35, 1.05, 19), (-73, 91, 40, 0.85, 20), (-63, 92, 43, 0.7, 20), (-52, 95, 42, 0.6, 18), (-41, 99, 36, 0.5, 14), (-31, 104, 27, 0.45, 9)]
    for r, (y, zc, L, out, m) in enumerate(rows):
        for i in range(m):
            a = (i + (r % 2) * 0.5 + R(-0.3, 0.3)) / m * 2 * math.pi; d = ar(math.sin(a), 0, math.cos(a)); top = max(0, math.cos(a)); low = max(0, -math.cos(a))
            if r < 3 and low > (0.1, 0.35, 0.6)[r] or r > 5 and low > 0.1: continue
            h = t.ray_cast(Vector(ar(0, y, zc) + d * 70), Vector(-d), 70)
            if not h[0]: continue
            p = np.array(h[0]) - d * 2.4; lay = ar(d[0] * out, 0.95 + R(-0.1, 0.1), d[2] * out + 0.12 + (0.3 if r < 2 else 0)); hank(p, lay, L * R(0.7, 1.25) * (1 + 0.2 * low), R(9, 14.5) * (0.62, 0.8, 1, 1, 1, 1, 0.9, 0.8)[r], w0(p) if y > -88 else H1, C['root'], tips(), (0.12 + 0.5 * (1 - top)) if r > 1 else 0.1, R(-0.28, 0.28), d, 3)
    for i in range(12): x = R(-9, 9); p = hw(R(-2, 11), 14.0 - abs(x) * 0.25, x); hank(p, (x * 0.06, 1.0, 0.36), R(18, 28), R(6, 9), H1, C['root'], tips(), 0.2, R(-0.2, 0.2))   # (a crest between its ears, swept back)
    for i in range(20):                                                              # (the fall of it under its throat and down its breast)
        a = R(-1, 1); y = R(-90, -60); h = t.ray_cast(Vector((a * 16, y, 20)), Z, 90)
        if h[0]: p = np.array(h[0]) + (0, 0, 2); hank(p, (a * 0.25, 0.42, -1), R(20, 36), R(7, 11), w0(p), C['root'], tips(), 0.12, R(-0.25, 0.25), (0, -1, 0))
    for i in range(22):                                                              # (the ragged ruff where the goat comes out of its back)
        a = i / 22 * 2 * math.pi * 2; k = 16 + (i % 2) * 4; d = ar(math.sin(a), math.cos(a) * 1.1, 0); q = ar(0, -3, 0) + d * k; h = t.ray_cast(Vector((q[0], q[1], 134)), -Z, 60); p = np.array(h[0]) if h[0] else ar(q[0], q[1], 121); hank(p - (0, 0, 1.4), d * 0.9 + (0, 0.35, 0.5), R(12, 20), R(5, 8), w0(p), C['root'], mix(C['goat2'], C['tip'], random.random()), 0.4, R(-0.2, 0.2), d + (0, 0, 0.6), 2)
    for i in range(9): y = 64 - i * 5.2; h = t.ray_cast(Vector((R(-2.5, 2.5), y, 200)), -Z, 200); hank(np.array(h[0]) - (0, 0, 1), (R(-0.3, 0.3), 1, 0.5), R(8, 13), 4.6, w0(h[0]), C['root'], C['back'], 0.3, 0, (0, 0, 1), 2)   # (thin bristles down its backbone)

# ================ the goat: its neck, and its head in a frame of its own (s ahead, u up), tilted on the end of it
NK = [J['goat1'], J['goat2'], J['goat3'], J['goatHead']]; GF = ar(0, -37.0, -20); GF /= np.linalg.norm(GF); GU = ar(0, GF[2], -GF[1]); G1, GJ1 = {'goatHead': 1}, {'goatJaw': 1}; GK = 1.16
def gto(V): V = np.asarray(V, float); return NK[3] + (V[:, :1] * (1, 0, 0) + (-V[:, 1:2]) * GF + V[:, 2:] * GU) * GK      # (from its own frame, looking along -y, to where it stands)
gp = lambda s, u, x=0: ar(x, -s, u); GH = lambda f: (lambda pts, both=False, fat=0.0: f.hull([gp(*p) for p in pts], both, fat))
def goat():
    K0 = curve([NK[0] - (0, -5, 9), NK[0], NK[1], NK[2], NK[3]], 20); f = Cut((0, -54, 102), (24, 26, 198), 0.8); rad = [17, 14.5, 10.8, 9.0, 8.2]; rr = lambda t: np.interp(t * 4, range(5), rad)
    for i in range(20): f.add(f.limb(K0[i], K0[i + 1], rr(i / 20), rr((i + 1) / 20), flat=(0.72, 1, 1)), 2)
    # (the knobs of its neck down the back of it, the cords down its sides, the windpipe)
    for i in range(3, 20, 3): d, x, y = frame(K0, i); q = K0[i] + np.cross((1, 0, 0), d) * -1 * rr(i / 20) * 0.96; bk = (q - K0[i]) / np.linalg.norm(q - K0[i]); bk = bk if bk[1] > 0 else -bk; q = K0[i] + bk * rr(i / 20) * 0.9; f.add(f.hull([q + d * 3 + (2.4, 0, 0), q - d * 3 + (2.4, 0, 0), q + d * 3.4, q - d * 3.4, q + bk * 4 + d * 1, q + bk * 4 - d * 2, q + bk * 3.4 + (1.2, 0, 0)], True), 0.8)
    f.add(f.chain([K0[2] + (9, -9, 0), K0[9] + (7.6, -5, 0), K0[18] + (6.4, -4, 0)], [2.6, 2.2, 1.8]), 1.0).add(f.chain([K0[4] + (0, -14, 0), K0[11] + (0, -10, -2), K0[19] + (0, -4, -8)], [3.4, 3.0, 2.8]), 1.6); V, T = f.skin(700); t = np.array([np.argmin(np.linalg.norm(K0 - p, axis=1)) / 20 for p in V])
    def nw(t): W = {k: np.zeros_like(t) for k in ('spine2', 'goat1', 'goat2', 'goat3')}; q = [('spine2', 0.12), ('goat1', 0.38), ('goat2', 0.62), ('goat3', 0.88)]; ix = np.interp(t, [a for _, a in q], range(4)); return {k: np.clip(1 - np.abs(ix - i), 0, 1) for i, (k, _) in enumerate(q)}
    def paint(P, N): n = noise(P[:, 0] * 0.2, P[:, 1] * 0.2, P[:, 2] * 0.1); K = mix(C['goat'], C['goat2'], n[:, None]); K = np.where((P[:, 2] < 130 + n * 9)[:, None], np.where((n > 0.5)[:, None], C['raw'] * 0.7, C['raw2']), K); return K * rnd(len(P), 0.8, 1.2)
    B.put(V, T, paint, smooth(nw(t), T, 3), HIDE)
    for i in range(46):                                                              # (its hair in hanks, long down the throat and the ridge)
        t0 = R(0.22, 0.97); a = R(0, 2 * math.pi) if i % 3 else R(-0.5, 0.5) - math.pi / 2; j = t0 * 20; c = K0[int(j)] + (K0[min(20, int(j) + 1)] - K0[int(j)]) * (j % 1); d, x, y = frame(K0, int(j)); o = ar(math.cos(a), 0, 0) + np.cross(d, (1, 0, 0)) * math.sin(a); front = o[1] < -0.4; p = c + o * rr(t0) * (0.66 if abs(math.cos(a)) > 0.7 else 0.9)
        w = {k: float(v[0]) for k, v in nw(np.array([t0])).items() if v[0] > 0.02}; hank(p, o * 0.42 - d * 0.9, R(12, 18) * (1.7 if front else 1), R(5, 8), w, C['nose'], mix(C['goat'], C['grey'], random.random() ** 3 * 0.6), 0.25, R(-0.25, 0.25), o, 2 if not front else 3)
    with After(gto):
        lip = lambda s: -5.6 - 2.0 * sm(22, 35, s) + 1.4 * sm(18, 12, s)
        f = Cut((0, -54, -20), (15, 14, 18), 0.45); s, u, x = -f.y, f.z, f.x; h = GH(f); l = lambda p, q, a, e, **k: f.limb(gp(*p), gp(*q), a, e, **k); b = lambda c, r: f.ball(gp(*c), (r[2], r[0], r[1]))
        f.add(h([(-7, 6, 4), (-8, -3, 6), (-6, -8, 5), (4, 10.4, 4), (11, 9.8, 5), (6, 4, 7.6), (14, 3, 7.4), (12, -4, 7), (4, -8, 6.4)], True)).add(h([(10, 9.8, 3.8), (12, 6, 6.6), (34, 3.4, 3), (35, -3, 4), (18, -4, 6.4), (24, 7.2, 3.4)], True), 0.8)        # (a narrow skull, the long face of bone)
        f.add(h([(28, 4.2, 3.2), (36.6, 2.2, 3.2), (39.4, -1.4, 2.8), (38.6, -8.4, 4), (31, -8, 5.2), (27, -3, 5.4)], True), 0.8).add(h([(19.5, 5.4, 5), (18, 8.6, 5.4), (12, 9.8, 8), (9, 6.8, 9), (13, 5.4, 9), (18, 4.4, 7.4)]), 0.5).add(h([(22, -0.4, 5.6), (13, 1.4, 8.4), (6, 0.6, 8), (7, -3, 7.6), (14, -2.4, 8), (22, -3, 5.6)]), 0.6).add(h([(12, -3, 6), (4, -3, 7), (2, -11, 5), (8, -11, 5.4)]), 0.8)   # (muzzle, brow, cheekbone, jaw muscle)
        f.cut(h([(18, 4.6, 5.2), (17, 2.2, 6), (11.6, 2.6, 7), (12, 5.4, 7), (15, 3, 12), (13, 5, 12), (17, 4.4, 12)]), 0.4).cut(h([(28, 1.4, 5.4), (18, 0.6, 6.8), (27, -3.4, 5.6), (18, -5, 6.2), (23, -0.6, 11), (23, -4.4, 11)]), 1.4).cut(h([(39.8, 0, 1.2), (39.8, -1.8, 1.6), (35.4, 0.8, 3.6), (36.4, -1, 4), (37, 0.6, 2)]), 0.3)   # (eye, the hollow of the cheek, nostril)
        f.cut(np.maximum((u - lip(s)) * 0.97, 12 - s), 0.3).cut(b((25, -7.2, 0), (13, 2.8, 3.4)), 0.5); V, T = f.skin(1100)
        def paint(P, N):
            y, z, ax = -P[:, 1], P[:, 2], np.abs(P[:, 0]); n = noise(P[:, 0] * 0.3, y * 0.2, z * 0.3); K = mix(C['goat'], C['goat2'], n[:, None]); K = mix(K, C['grey'], (sm(24, 36, y) * 0.55 + (N[:, 2] > 0.75) * (y > 16) * 0.3)[:, None]); K = np.where(((z < lip(y) + 1.0) & (y > 12))[:, None], C['nose'], K)
            K = mix(K, C['nose'], (np.exp(-(((y - 14) / 4) ** 2 + ((z - 3.8) / 3) ** 2)) * (ax > 4))[:, None]); inn = (y > 12) & (N[:, 2] < -0.1) & (ax < 3.6) & (z < 0); return np.where(inn[:, None], C['gum'], K) * rnd(len(P), 0.82, 1.18)
        B.put(V, T, paint, G1, HIDE)
        for sd in (-1, 1):
            eye(gp(14.6, 3.9, sd * 6.3), (sd * 1, -0.42, 0.02), 1.3, G1, C['gold'], EYEG, 0, 0.24)
            for i in range(4): tooth(gp(29 - i * 3.6, lip(29 - i * 3.6) + 1.0, sd * (4.0 + i * 0.45)), (0, 0, -1), R(1.9, 2.5), 1.6, (0, 0, 0), G1, 4, seg=2)
            # (the horns: a scimitar each, ridged from brow to near the point, back over its neck and out)
            m = 30; HN = curve([gp(8, 6, sd * 3.6), gp(3, 17, sd * 5.6), gp(-9, 28, sd * 10), gp(-25, 34, sd * 16.5), gp(-42, 33, sd * 24), gp(-55, 24, sd * 31), gp(-60, 11, sd * 35)], m)
            tube(HN, lambda i, a: (5.2 * (1.0 - i / m) ** 0.72 + 0.2) * (1.13 if i % 2 == 0 and i < 25 else 0.93), 6, lambda i, a: mix(C['horn0'], C['horn1'], (0.75 if i % 2 == 0 else 0.1) * (0.5 + 0.5 * i / m) + 0.1) * R(0.8, 1.2), G1, WET, (0.72, 1.18), 0.5)
            E = [gp(3, 3, sd * 7), gp(1, 5, sd * 9), gp(-5, 1.5, sd * 18), gp(-12, -6, sd * 23), gp(-5, -3.4, sd * 15), gp(0, 0.4, sd * 8)]; V = np.array(E + [gp(-4, 0.4, sd * 14.5) + (0, -0.7, 0), gp(-5, 0.2, sd * 14.5) + (0, 0.9, 0)]); T = np.array([(i, (i + 1) % 6, 6) for i in range(6)] + [(i, (i + 1) % 6, 7) for i in range(6)]); B.put(V, outward(V, T, V[:6].mean(0)), np.array([C['raw2']] * 6 + [C['goat2']] * 6), G1, HIDE)
        gj = gp(4.6, -7.2); gop = lambda V: rot(V, ar(0, gj[1], gj[2]), 0.3)
        with After(gop):
            f = Cut((0, -52, -26), (12, 4, 0), 0.45); s, u, x = -f.y, f.z, f.x; h = GH(f); f.add(h([(37.6, -8.6, 3), (37.8, -10.6, 2.6), (33, -13.8, 3), (29, -8.4, 4.4), (26, -12.8, 3.6)], True)).add(h([(33, -8.4, 4.2), (32, -12.6, 3.2), (3, -5, 6.8), (3, -12, 4.6), (14, -14, 4.2), (18, -7, 5)]), 0.8).add(h([(32, -10, 3.4), (32, -13, 3), (10, -10.6, 4.4), (10, -13, 4)], True), 0.8)
            f.keep(u - (lip(s) - 0.35), 0.3).cut(f.ball(gp(24, -7.4), (3.4, 11.5, 2.4)), 0.4); V, T = f.skin(420)
            def paint(P, N): y, z, ax = -P[:, 1], P[:, 2], np.abs(P[:, 0]); n = noise(P[:, 0] * 0.3, y * 0.2, z * 0.3); K = mix(C['goat'], C['goat2'], n[:, None]); inn = (N[:, 2] > 0.2) & (ax < 3.8) & (y > 12); return np.where(inn[:, None], C['gum'], K) * rnd(len(P), 0.82, 1.18)
            B.put(V, T, paint, GJ1, HIDE)
            for i in range(6): xx = (i - 2.5) * 0.95; tooth(gp(36.4 - abs(xx) * 0.5, -8.2, xx), (0, -0.4, 1), R(1.8, 2.6), 0.85, (0, 0, 0), GJ1, 4, seg=2)
            for sd in (-1, 1):
                for i in range(4): tooth(gp(27 - i * 3.6, lip(27 - i * 3.6) - 1.4, sd * (3.6 + i * 0.4)), (0, 0, 1), 2.4, 1.2, (0, 0, 0), GJ1, 4, seg=2)
            tube(np.array([gp(10, -8.8), gp(20, -8.0), gp(28, -8.0), gp(34, -8.4)]), lambda i, a: (2.4, 2.4, 2.2, 1.0)[i], 5, lambda i, a: C['flesh'] * 0.6, GJ1, WET, (1, 0.4))
            for i in range(9): a = R(-1, 1); hank(gp(R(20, 33), -12.6, a * 2.4), (a * 0.12, 0.25, -1), R(16, 31), R(3.4, 5.4), GJ1, C['nose'], mix(C['goat2'], C['grey'], random.random() * 0.6), 0.05, R(-0.18, 0.18), (0, -1, 0))   # (its beard)

# ================ the serpent: down the tail's bones, then its head (its frame: s ahead along +y, u up)
SO = J['snakeHead'] * (0, 1, 1); TB = [J[f'tail{i}'] * (0, 1, 1) for i in range(1, 12)] + [SO]; SK = 1.0; sto = lambda V: SO + np.asarray(V, float) * (-1, -1, 1) * SK; S1, SJ1, SF, ST = {'snakeHead': 1}, {'snakeJaw': 1}, {'snakeFang': 1}, {'snakeTongue': 1}
srad = lambda t: np.interp(t, [0, 0.08, 0.2, 0.45, 0.7, 0.86, 0.95, 1.0], [17, 15.4, 13.4, 14.0, 13.2, 10.8, 8.8, 8.4])   # (chimera-rig.js GIRTH is this: change them together)
def tailW(t):   # (t: how far down the tail, 0 to 1 by its bones)
    q = t * 11 - 0.5; W = {}
    for i in range(12): v = max(0.0, 1 - abs(min(max(q, 0), 11) - i)); n = f'tail{i + 1}' if i < 11 else 'snakeHead'; W.update({n: v} if v > 0 else {})
    return W
def serpent():
    N = 96; P = curve(TB, N)
    for _ in range(12): P[1:-1] = (P[:-2] + P[2:] + 2 * P[1:-1]) / 4                  # (the bones' line eased)
    P = np.concatenate([P, [SO + (0, 5, 0)]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); tt = lambda q: np.interp(q, L, np.append(np.linspace(0, 1, N + 1), 1))
    def at(q): c = ar(*[np.interp(q, L, P[:, i]) for i in range(3)]); d, _, _ = frame(P, int(np.interp(q, L, range(len(P))))); x = ar(1, 0, 0); y = np.cross(x, d); return c, x, y if y[2] > 0 else -y, d
    # (the hide under its plates, seen where a bend parts them)
    Q = np.array([at(q)[0] for q in np.linspace(0, L[-1], 40)]); tq = [tt(q) for q in np.linspace(0, L[-1], 40)]; tube(Q, lambda i, a: srad(tq[i]) * 0.93, 9, lambda i, a: C['zig'] * R(0.7, 1.3), lambda i: tailW(tq[i]), SCALE, (1, 0.92))
    # (its plates: rows of keeled kites, each over the one behind it, big down the back; the belly's one broad scute to a row)
    q = 7.0; row = 0; per = 11; V, T, K, WW = [], [], [], []; arc = (2 * math.pi - 1.75) / per
    while q < L[-1]:
        c, x, y, d = at(q); t = tt(q); r = srad(t); W = tailW(t); ln = 5.9 * r / 12.5 + 0.5; zz = abs((q / 34) % 1 - 0.5) * 4 - 1; O = lambda a, k, f: c + (x * math.sin(a) + y * math.cos(a) * 0.93) * r * k - d * f
        for i in range(-(per // 2) - 1, per // 2 + 2):
            a = (i + (row % 2) * 0.5) * arc
            if abs(a) > math.pi - 0.8: continue
            h = arc * 0.6; up = abs(a); keel = 1.17 if up < 1.0 else 1.12; m = len(V); mid = abs(a / arc - zz * 1.15); dk = mid < 1.05; edge = 1.05 <= mid < 1.7 and up < 1.5; side = up > 1.5 and (row // 3 + i) % 4 == 0; base = (C['zig'] if dk or side else mix(C['snake2'], C['edge'], 0.45) if edge else mix(C['snake'], C['snake2'], sm(1.2, 2.3, up))) * R(0.78, 1.22)
            V += [O(a, 0.97, -ln * 0.75), O(a - h, 1.0, ln * 0.3), O(a + h, 1.0, ln * 0.3), O(a, keel - 0.04, ln * 0.35), O(a, keel, ln * 1.5), O(a, 0.95, ln * 1.1)]; WW += [W] * 6; T += [(m, m + 3, m + 1), (m, m + 2, m + 3), (m + 1, m + 3, m + 4), (m + 3, m + 2, m + 4), (m + 1, m + 4, m + 5), (m + 4, m + 2, m + 5)]; K += [base * 0.8, base * 0.95, base, base * 1.15, base * 0.4, base * 0.4]
        m = len(V); A0 = math.pi - 0.98; b = mix(C['plate'], C['plate2'], random.random() ** 2) * R(0.8, 1.15)
        for i in range(4): a = A0 + i / 3 * (2 * math.pi - 2 * A0); V += [O(a, 0.97, -ln * 0.9), O(a, 1.07, ln * 0.95)]; WW += [W] * 2
        for i in range(3): e = m + i * 2; T += [(e, e + 1, e + 3), (e, e + 3, e + 2)]; k = b * (0.8 if i != 1 else 1); K += [k, k * 0.92]
        row += 1; q += ln * 0.98
    V = np.array(V); T = np.array(T); cen = V[T].mean(1); ax = P[np.argmin(((cen[:, None, :] - P[None, ::3]) ** 2).sum(2), 1) * 3]; T2 = outward(V, T, ax); names = {k for w in WW for k in w}; B.put(V, T2, np.array(K), {k: np.array([w.get(k, 0) for w in WW]) for k in names}, SCALE)
SLIP = lambda s: -2.6 - 2.2 * sm(26, 10, s) + 1.2 * sm(10, 4, s) + 0.7 * sm(36, 43, s)   # (its lip: down at the cheek, up at the corner)
def serpentHead():   # (forty-three long from the neck to the nose: chimera-rig.js HEAD)
    with After(sto):
        f = Cut((0, -50, -17), (24, 16, 20), 0.4); s, u, x = -f.y, f.z, f.x; h = GH(f); l = lambda p, q, a, e, **k: f.limb(gp(*p), gp(*q), a, e, **k); b = lambda c, r: f.ball(gp(*c), (r[2], r[0], r[1]))
        f.add(l((-10, -0.4, 0), (6, 0, 0), 8.0, 8.4)).add(h([(-1, 5.6, 5), (3, 7.8, 5), (14, 8.6, 4.4), (24, 7, 5), (4, 5, 12.4), (-5, 4, 9), (-6, -3, 9), (10, 3.6, 17), (3, -2, 14), (10, -4, 16.6), (18, 3.6, 14), (20, -4, 12.6), (0, -5, 10)], True), 1.5)     # (neck; a skull as wide as it is long, the great glands of its venom)
        f.add(h([(20, 7.4, 4.4), (24, 6.4, 8.8), (22, -4, 11), (41, 3.2, 3.6), (43.4, 1.6, 3.2), (43.6, -3.8, 3.0), (40, -4.4, 5.6), (38, 2.8, 5.2)], True), 0.8)                                                                       # (the snout: a wedge cut square at its end)
        f.add(h([(33.5, 4.6, 5.2), (31, 7.6, 5.6), (20, 10.2, 10), (16.5, 8, 12.6), (22, 6.2, 12.4), (31, 4.6, 8.2)], False), 0.5)                                                                                                      # (the shelf over its eye)
        f.cut(h([(30.5, 4.8, 7), (30, 2.2, 7.2), (24, 2.2, 9.4), (24, 5.4, 9.6), (28, 3, 15), (26, 5.6, 15)]), 0.3).cut(h([(36.6, 1.4, 5.4), (36, -0.6, 5.6), (33, 1.4, 6.6), (33, -0.4, 7), (35, 0.6, 10)]), 0.3).cut(h([(42.4, 1.4, 2.6), (42.4, 0, 2.8), (40, 1, 4), (40.6, 0, 4.6), (42, 0.6, 6)]), 0.2).cut(l((38, 5.4, 0), (4, 10, 0), 0.8, 1.6), 2)   # (its eye, the pit it feels heat with, its nostril, the furrow of its crown)
        f.cut(np.maximum((u - SLIP(s)) * 0.98, 5 - s), 0.3).cut(b((24, -3.4, 0), (18, 3.4, 8.6)), 0.5); V, T = f.skin(1500)
        def paint(P, N):
            y, z, ax = -P[:, 1], P[:, 2], np.abs(P[:, 0]); n = noise(P[:, 0] * 0.3, y * 0.25, z * 0.3 + 7); K = mix(C['snake'], C['snake2'], n[:, None]); v = np.abs(ax - np.clip((26 - y) * 0.5, 0, 9)); K = mix(K, C['zig'], (sm(3, 1.6, v) * (z > 3.5) * (y < 28))[:, None]); band = np.abs(z - (3.4 - (27 - y) * 0.2)); K = mix(K, C['zig'], (sm(2.6, 1.4, band) * (ax > 6) * sm(33, 29, y))[:, None])
            K = np.where(((z < SLIP(y) + 2.4) & (y > 4) & (N[:, 2] > -0.6))[:, None], np.where((np.sin(y * 1.45) > 0.1)[:, None], C['lip'], C['plate2'] * 0.6), K); inn = (y > 6) & (N[:, 2] < -0.15) & (ax < 9.4) & (z < 1.6) & (z > SLIP(y) - 0.6); return np.where(inn[:, None], np.where((np.sin(y * 1.2) > 0)[:, None], C['flesh'], C['gum']), K) * rnd(len(P), 0.8, 1.2)
        B.put(V, T, paint, S1, SCALE)
        # (its crown under small keeled plates, laid back one over the next, bigger towards the neck)
        t = BVHTree.FromPolygons([Vector(p) for p in V], T.tolist())
        for r0, q in enumerate(np.arange(36, -6, -3.3)):
            wd = 2.7 + (36 - q) * 0.035; half = np.interp(q, [-6, 4, 12, 22, 36], [8, 12, 13.5, 7.5, 3.4])
            for x0 in np.arange(-half + (r0 % 2) * wd * 0.5, half + 0.1, wd):
                hit = t.ray_cast(Vector((x0, -q, 30)), -Z, 40)
                if not hit[0] or hit[1].z < 0.35: continue
                c0, n = np.array(hit[0]), np.array(hit[1]); b = ar(0, 1, 0) - n * n[1]; b /= np.linalg.norm(b); e = np.cross(n, b); L0 = 3.0 + (36 - q) * 0.03; k = mix(C['snake'], C['snake2'], random.random()) * R(0.8, 1.25) * (0.5 if abs(abs(x0) - np.clip((26 - q) * 0.5, 0, 9)) < 1.6 and q < 28 else 1.1)
                Q = np.array([c0 - b * L0 * 0.5 - n * 0.3, c0 - e * wd * 0.52 + n * 0.05, c0 + e * wd * 0.52 + n * 0.05, c0 + n * 0.75, c0 + b * L0 * 0.8 + n * 0.95, c0 + b * L0 * 0.5 - n * 0.2]); F = np.array([(0, 3, 1), (0, 2, 3), (1, 3, 4), (3, 2, 4), (1, 4, 5), (4, 2, 5)]); B.put(Q, outward(Q, F, c0 - n * 0.4), np.array([k * 0.85, k, k * 1.05, k * 1.2, k * 0.4, k * 0.4]), S1, SCALE)
        for sd in (-1, 1):
            eye(gp(27.4, 3.7, sd * 8.7), (sd * 0.9, -1, 0.02), 1.6, S1, C['venom'], EYES, 1, 0.16)
            # (a crown of horned scales: two great ones over each eye, smaller ones back along the brow and round the jaw)
            for q, d, L0, r in (((26, 8.4, 8.6), (0.35, 0.75, 1), 9.5, 2.2), ((20.5, 9, 10.6), (0.55, 1, 0.85), 8.5, 2.0), ((14, 7.4, 13), (0.8, 1.1, 0.5), 6.5, 1.8), ((8, 4.4, 15.6), (1, 1.0, 0.25), 6, 1.8), ((5, 0, 15.6), (1, 1.1, -0.1), 5, 1.7), ((31.5, 6.8, 5.6), (0.2, 0.7, 1), 4.5, 1.5)): p = gp(q[0], q[1], sd * q[2]); P = np.array([p + ar(sd * d[0], d[1], d[2]) * t * L0 / 1.3 + ar(0, 0.12, 0) * t * t * L0 for t in (-0.15, 0.35, 1)]); tube(P, lambda i, a: (r, r * 0.8, 0.12)[i], 4, lambda i, a: mix(C['zig'], C['edge'], i / 2.4), S1, SCALE, (1.2, 0.8), 0.78)
            for i in range(3): tooth(gp(22 - i * 4.4, -2.0, sd * 4.6), (0, 0.3, -1), 2.2, 0.7, (0, 0.3, 0), S1, 4, seg=2)
            # (the fangs, folded back along the roof in their sheaths; snakeFang swings them down)
            F = curve([gp(37.4, -1.6, sd * 3.2), gp(34.4, -3.7, sd * 3.3), gp(26, -4.4, sd * 3.6), gp(18.5, -2.4, sd * 3.8)], 6); tube(F, lambda i, a: 1.6 * (1.03 - i / 6) ** 0.75, 5, lambda i, a: mix(C['bone0'], C['bone'] * 1.1, min(1, i / 2.5)), SF, WET); tube(F[:4], lambda i, a: (1.6, 1.8, 1.8, 1.5)[i], 6, lambda i, a: mix(C['flesh'], C['gum'], i / 4), SF, WET)
        P = np.array([gp(q, -3.4) for q in (12, 21, 30)]); tube(P, lambda i, a: 1.0, 4, lambda i, a: C['nose'], ST, WET, (1, 0.6))      # (the tongue, forked; snakeTongue slides it out through the notch of the lip)
        for sd in (-1, 1): tube(np.array([gp(30, -3.4), gp(35, -3.3, sd * 0.9), gp(41, -2.9, sd * 2.8)]), lambda i, a: (0.8, 0.6, 0.1)[i], 4, lambda i, a: C['nose'], ST, WET, (1, 0.7))
        f = Cut((0, -50, -19), (22, 4, 0), 0.4); s, u, x = -f.y, f.z, f.x; h = GH(f)
        f.add(h([(-4, -4, 8), (-3, -8, 6), (8, -4, 14.6), (8, -10, 9), (20, -4, 11.6), (20, -9.6, 7), (6, -11, 5)], True)).add(h([(18, -4, 11.6), (18, -9.6, 6.6), (42, -3.4, 3), (42.4, -6, 2.6), (38, -8, 3.2), (39, -3.6, 5)], True), 0.8)
        f.keep(u - (SLIP(s) - 0.35), 0.3).cut(f.ball(gp(23, -4.6), (7.6, 16.6, 3.2)), 0.5); V, T = f.skin(620)
        def paint(P, N): y, z, ax = -P[:, 1], P[:, 2], np.abs(P[:, 0]); n = noise(P[:, 0] * 0.3, y * 0.25, z * 0.3 + 7); K = mix(C['plate2'], C['plate'], n[:, None]) * 0.85; K = np.where(((z > SLIP(y) - 2.6) & (np.sin(y * 1.45) > 0.1))[:, None], C['lip'], K); inn = (N[:, 2] > 0.2) & (ax < 9) & (y > 7) & (z < SLIP(y) - 0.6); return np.where(inn[:, None], np.where((np.sin(y * 1.2) > 0)[:, None], C['flesh'], C['gum']), K) * rnd(len(P), 0.8, 1.2)
        B.put(V, T, paint, SJ1, SCALE)
        for sd in (-1, 1):
            for i in range(6): s0 = 39 - i * 4.6; tooth(gp(s0, SLIP(s0) - 1.2, sd * np.interp(s0, [12, 22, 40], [10.4, 8.6, 3.2])), (0, 0.3, 1), 2.8 - i * 0.12, 0.75, (0, 0.35, 0), SJ1, 4, seg=2)
        gape(lambda k: gp(5 + k * 7, SLIP(5 + k * 7) + 0.2, 14.6 - k * 0.8), lambda k: gp(5 + k * 7, SLIP(5 + k * 7) - 0.6, 13.8 - k * 0.8), 'snakeHead', 'snakeJaw')

if want('body'): bv, bt, bw = trunk(); claws()
i0 = len(B.V)
if want('lion'): lion()
HEADS = list(range(i0, len(B.V)))
if want('goat'): goat()
i0 = len(B.V)
if want('mane') and want('body'): mane(bv, bt, bw)
HEADS += [i for i in range(i0, len(B.V)) if B.V[i][0][1] < -73]   # (what goes on the stand with the lion's head: the hanks from behind its ears forward)
if want('serpent'): serpent()
if want('viper'): serpentHead()

# ---- all of it together: how open to the sky each corner is, laid into the triangles' colours; every triangle its own corners, flat
n0 = np.cumsum([0] + [len(v) for v in B.V]); PV, FT, KF, MT = np.concatenate(B.V), np.concatenate([t + k for t, k in zip(B.T, n0)]), np.concatenate(B.C), np.concatenate(B.M); op, _ = openness(PV, FT, 26, 22); of = op[FT].mean(1); KF = KF * (0.34 + 0.66 * np.clip((of - 0.12) / 0.75, 0, 1) ** 1.1)[:, None]
# (the game's light makes painted corners much brighter than they are here: what is pale taken down most, the eyes left as they are)
GAIN = {HIDE: 0.62, SCALE: 0.42, WET: 0.55}; KF = KF * np.vectorize(lambda m: GAIN.get(m, 1.0))(MT)[:, None]
for i, n in enumerate(('hide', 'scale', 'wet', 'eyeLion', 'eyeGoat', 'eyeSnake')): print('PART', n, int((MT == i).sum()))
print('SCULPT', len(FT), 'triangles')
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); ai = arm.matrix_world.inverted(); eb = arm.data.edit_bones
def bone(n, par, a, b): e = eb.get(n) or eb.new(n); e.head, e.tail, e.parent = ai @ Vector(a), ai @ Vector(b), eb[par]; e.use_connect = False
one = lambda p: sto(np.array([p]))[0]
bone('snakeJaw', 'snakeHead', one(gp(5, -4.0)), one(gp(17, -4.4))); bone('snakeFang', 'snakeHead', one(gp(37.2, -1.8)), one(gp(27.6, -2.6))); bone('snakeTongue', 'snakeHead', one(gp(12, -3.4)), one(gp(24, -3.4)))
gt = gto(np.array([gp(4.6, -7.2)]))[0]; bone('goatJaw', 'goatHead', gt, gt + GF * 8); bpy.ops.object.mode_set(mode='OBJECT'); MATS = []
for n, rough in (('hide', 0.92), ('scale', 0.8), ('wet', 0.6), ('eyeLion', 0.75), ('eyeGoat', 0.75), ('eyeSnake', 0.75)):
    mt = bpy.data.materials.new(n); mt.use_nodes = True; bs = next(q for q in mt.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = rough; vc = mt.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; mt.node_tree.links.new(vc.outputs[0], bs.inputs['Base Color']); MATS.append(mt)
def mesh(name, P, F, K, M):   # (flat: three corners to each triangle)
    m = bpy.data.meshes.new(name); m.from_pydata(P[F].reshape(-1, 3).tolist(), [], np.arange(len(F) * 3).reshape(-1, 3).tolist()); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    for q in MATS: m.materials.append(q)
    ca = m.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.repeat(K, 3, 0), np.ones((len(K) * 3, 1))], 1).astype(np.float32).ravel()); m.polygons.foreach_set('material_index', M.astype(np.int32)); m.polygons.foreach_set('use_smooth', np.zeros(len(F), bool)); m.color_attributes.active_color = ca; m.update(); return o, m
o, m = mesh('chimera5', PV, FT, KF, MT); names = sorted({k for w in B.W for k in w}); WA = np.zeros((len(PV), len(names)))
for i, w in enumerate(B.W):
    for k, v in w.items(): WA[n0[i]:n0[i + 1], names.index(k)] = v
th = np.sort(WA, 1)[:, -4][:, None]; WA = np.where(WA >= np.maximum(th, 0.01), WA, 0); WA /= WA.sum(1, keepdims=True) + 1e-12; WC = WA[FT.ravel()]
for j, k in enumerate(names):
    g = o.vertex_groups.new(name=k); q = np.round(WC[:, j], 2)
    for v in np.unique(q[q > 0]): g.add(np.nonzero(q == v)[0].tolist(), float(v), 'REPLACE')
o.parent = arm; md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm
if OUT != '-':
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_yup=True, export_skins=True, export_normals=True, export_vertex_color='MATERIAL'); print('WROTE', OUT, os.path.getsize(OUT) // 1024, 'KB')
# ---- and its head by itself, for the stand by the offering: the lion's, cut behind the mane, the cut closed
if OUT != '-' and want('lion') and want('mane'):
    keep = np.zeros(len(PV), bool)
    for i in HEADS: keep[n0[i]:n0[i + 1]] = True
    ft = keep[FT].all(1); P2 = PV.copy(); P2[:, 1] = np.minimum(P2[:, 1], -58); k = len(P2); a = np.arange(12) / 12 * 2 * math.pi; st = np.concatenate([[(0, -66, 90)], np.stack([np.sin(a) * 15.5, np.full(12, -67.0), 90 + np.cos(a) * 16.5], 1)]); o2, m2 = mesh('chimeraHead5', np.concatenate([P2, st]), np.concatenate([FT[ft], [(k, k + 1 + (i + 1) % 12, k + 1 + i) for i in range(12)]]), np.concatenate([KF[ft], np.tile(C['raw2'] * 0.6, (12, 1))]), np.concatenate([MT[ft], np.full(12, WET)]))
    bpy.ops.object.select_all(action='DESELECT'); o2.select_set(True); bpy.context.view_layer.objects.active = o2; hd = os.path.join(os.path.dirname(OUT), 'chimeraHead5.glb'); bpy.ops.export_scene.gltf(filepath=hd, export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_normals=True, export_vertex_color='MATERIAL'); print('WROTE', hd, os.path.getsize(hd) // 1024, 'KB', len(m2.polygons), 'triangles'); bpy.data.objects.remove(o2)

# ---- pictures, when asked for
if PIC:
    s = bpy.context.scene; s.render.engine = 'BLENDER_WORKBENCH'; s.render.resolution_x, s.render.resolution_y = 960, 640; sh = s.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = False; sh.show_shadows = True; s.display.render_aa = '8'; s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = 2.0
    w = bpy.data.worlds.new('w'); s.world = w; w.color = (0.1, 0.1, 0.11); c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; c.clip_end = 4000; c.lens = 60; arm.hide_render = True
    VW = {'side': ((640, -120, 170), (0, 60, 95)), 'front': ((170, -470, 130), (0, -50, 105)), 'lion': ((85, -230, 92), (0, -108, 84)), 'lionS': ((170, -120, 90), (0, -112, 84)), 'lionF': ((10, -260, 70), (0, -108, 86)), 'goat': ((110, -170, 190), (0, -48, 190)), 'viper': ((60, 400, 50), (0, 280, 13)), 'viperS': ((140, 280, 26), (0, 278, 12)), 'coil': ((150, 150, 110), (0, 160, 38)), 'back': ((-330, 380, 210), (0, 60, 80)), 'mouth': ((40, -215, 60), (0, -112, 74)), 'wound': ((200, -20, 110), (0, 0, 92))}
    pose = arm.pose.bones
    for k in (A[4].split(',') if len(A) > 4 else VW):
        op2 = k.endswith('!'); q = VW[k.rstrip('!')]; co.location = q[0]; co.rotation_euler = (Vector(q[1]) - Vector(q[0])).to_track_quat('-Z', 'Y').to_euler()
        for n, a in (('snakeJaw', 1.0), ('snakeFang', -1.35)):
            pb = pose[n]; pb.matrix_basis.identity()
            if op2: bpy.context.view_layer.update(); M = arm.matrix_world @ pb.matrix; h = M.to_translation(); pb.matrix = arm.matrix_world.inverted() @ (Matrix.Translation(h) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation(-h)) @ M
        bpy.context.view_layer.update(); s.render.filepath = f"{PIC}/{k.rstrip('!')}{'O' if op2 else ''}.png"; bpy.ops.render.render(write_still=True)
