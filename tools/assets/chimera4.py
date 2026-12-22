# The Chimera sculpted anew (the user, 22 Dec 2026: "rework the model… especially the snake… next level detailed… the colours
# not so colourful"): "a lion in front, a serpent behind, a goat in the middle" (Iliad 6), all of it modelled here from
# masses (tools/assets/sculpt.py) over the bones of the last one (chimera.py), so what moves it (chimera-rig.js) stays as it is:
#   the lion    a gaunt old male: ribs, shoulder blades and tendons under a dun hide, a broad head with sunk eyes and a
#               split snarling lip, and a near-black mane of some hundreds of curved locks, lighter at their tips
#   the goat    a wild goat's narrow skull on a shaggy neck, the horns knobbed and swept back
#   the serpent a nose-horned viper, the snake of the Greek hills (Vipera ammodytes): a broad flat head on a thin neck, the
#               horn on its snout, shields over its eyes, a dark zigzag down a grey back; each scale of its body a piece of
#               its own, keeled and laid over the next; fangs that swing out as it opens, a tongue that comes and goes
# Colours are painted on its corners, in few and dull tones, with the depth of every fold laid in. No pictures, no clips:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/chimera4.py -- assets/models/pack/chimera3.glb assets/models/pack/chimera4.glb [folder for pictures] [parts]
# Lengths are the model's own units; Blender's axes: it looks along -y, z is up, x its left. In a head's own frame s is how far
# ahead, u how high, x across.
import bpy, sys, math, random, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from sculpt import Form, Beast, hexc, mix, sm, noise, cells, openness

A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[:2]; PIC = A[2] if len(A) > 2 else ''; ONLY = A[3].split(',') if len(A) > 3 and A[3] != 'all' else None
want = lambda k: not ONLY or k in ONLY
random.seed(11); np.random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if 'cosphere' in o.name.lower(): bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); old = next(o for o in bpy.data.objects if o.type == 'MESH')
arm.animation_data_clear()
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update(); bpy.data.objects.remove(old)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
J = {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
HIDE, SCALE, WET, EYEL, EYEG, EYES = range(6); B = Beast()
C = {k: hexc(v) for k, v in dict(back='3d352c', flank='655849', belly='85775f', pale='978a72', soot='17130f', nose='0f0c0b', root='0b0908', mane='241c16', tip='5a4c3b', ash='7a6d59', goat='1f1e20', goat2='3b393a', grey='6c6762',
    horn0='1d1814', horn1='5f5342', bone='b3a584', bone0='5e4d36', gum='4a1f1c', flesh='6e2f2a', dark='1c0b0a', olive='4a4b3c', olive2='66644e', zig='14140f', plate='7d765d', plate2='3a372c', lip='8b8468', amber='e08a1c', gold='c9a13a', venom='b9b32a', black='030303', scar='6e4b40').items()}
X, Z = Vector((1, 0, 0)), Vector((0, 0, 1))

# ---- small pieces laid on by hand: cones bent along a curve, locks of hair, eyes
def frame(P, i):
    d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d = d / (np.linalg.norm(d) + 1e-9); x = np.cross(d, (0, 0, 1)); n = np.linalg.norm(x); x = x / n if n > 0.05 else np.array((1.0, 0, 0)); return d, x, np.cross(x, d)
def curve(K, n):   # (n + 1 points of a smooth curve through K)
    K = [np.array(k, float) for k in K]; m = len(K) - 1; out = []
    for j in range(n + 1):
        t = j / n * m; i = min(m - 1, int(t)); u = t - i; a, b = K[i], K[i + 1]; p, q = K[max(0, i - 1)], K[min(m, i + 2)]; out.append(((2 * a) + (b - p) * u + (2 * p - 5 * a + 4 * b - q) * u * u + (3 * a - p - 3 * b + q) * u ** 3) * 0.5)
    return np.array(out)
# a tube down the points P: rad(i, angle) its half-width there, col(i, angle) its colour, w its weights (or w(i)); closed at both ends
def tube(P, rad, n, col, w, mat, flat=(1, 1), turn=0.0):
    V, K, T, WW = [], [], [], []
    for i in range(len(P)):
        d, x, y = frame(P, i)
        for j in range(n): a = turn + j / n * 2 * math.pi; r = rad(i, a); V.append(P[i] + x * math.cos(a) * r * flat[0] + y * math.sin(a) * r * flat[1]); K.append(col(i, a)); WW.append(w(i) if callable(w) else w)
    for i in range(len(P) - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; T += [(a, b, b + n), (a, b + n, a + n)]
    for e in (0, len(P) - 1):
        V.append(P[e]); K.append(col(e, 0)); WW.append(w(e) if callable(w) else w); m = len(V) - 1
        for j in range(n): a, b = e * n + j, e * n + (j + 1) % n; T.append((a, m, b) if e == 0 else (a, b, m))
    # (turned outwards, whichever way the frame ran)
    V = np.array(V); T = np.array(T); a, b, c = V[T[0]]; 
    if np.dot(np.cross(b - a, c - a), (a + b + c) / 3 - P[0]) < 0: T = T[:, ::-1]
    names = {k for q in WW for k in q}; B.put(V, T, np.array(K), {k: np.array([q.get(k, 0) for q in WW]) for k in names}, mat)
def tooth(p, d, L, r, bend, w, n=6, dark=0.35, mat=WET):   # (from p along d, L long, leaning over towards bend at its point)
    d = np.array(d, float); d /= np.linalg.norm(d); bend = np.array(bend, float); P = np.array([np.array(p) + d * L * t + bend * L * t * t for t in np.linspace(-0.12, 1, 7)]); tube(P, lambda i, a: r * (1.12 - i / 6) ** 0.75 + 0.02, n, lambda i, a: mix(mix(C['bone0'], C['gum'], dark), C['bone'], min(1, i / 2.5)), w, mat)
# a lock of hair: from p along d, falling by droop, L long and W wide at its widest, three-sided, bending; root and tip its colours
def lock(p, d, L, W, w, c0, c1, droop=0.3, curl=0.0, thick=0.5, seg=5, up=None):
    d = np.array(d, float); d /= np.linalg.norm(d) + 1e-9; u = np.array(up if up is not None else (0, 0, 1), float); s = np.cross(d, u); s = s / np.linalg.norm(s) if np.linalg.norm(s) > 0.05 else np.array((1.0, 0, 0)); V, K, T = [], [], []
    for i in range(seg):
        t = i / seg; q = np.array(p) + d * L * t + np.array((0, 0, -1.0)) * droop * L * t * t + s * curl * L * math.sin(t * 2.6) * t; tn = d + np.array((0, 0, -2.0)) * droop * t; tn /= np.linalg.norm(tn); sd = np.cross(tn, np.cross(s, tn)); sd = s; o = np.cross(sd, tn); wd = W * (0.55 + 1.7 * t * (1 - t) - 0.5 * t ** 2); c = mix(c0, c1, t ** 1.3)
        V += [q - sd * wd * 0.5, q + sd * wd * 0.5, q + o * wd * thick]; K += [c * 0.75, c * 0.75, c * 1.15]
    V.append(np.array(p) + d * L + np.array((0, 0, -1.0)) * droop * L + s * curl * L * 0.5); K.append(c1)
    for i in range(seg - 1):
        for a, b in ((0, 1), (1, 2), (2, 0)): T += [(i * 3 + a, i * 3 + b, i * 3 + 3 + b), (i * 3 + a, i * 3 + 3 + b, i * 3 + 3 + a)]
    k = (seg - 1) * 3; T += [(k, k + 1, len(V) - 1), (k + 1, k + 2, len(V) - 1), (k + 2, k, len(V) - 1)]; V = np.array(V); T = np.array(T); a, b, c = V[T[4]]; m = V[3:6].mean(0)
    if np.dot(np.cross(b - a, c - a), (a + b + c) / 3 - m) < 0: T = T[:, ::-1]
    B.put(V, T, np.array(K), w, HIDE)
# an eye: a ball at c looking along out, its iris lit from within, a pupil standing on it (tall: a cat's or a snake's slit; not: a goat's bar)
def eye(c, out, r, w, col, mat, tall=1.0, wide=0.26):
    c = np.array(c, float); o = np.array(out, float); o /= np.linalg.norm(o); x = np.cross((0, 0, 1), o); x /= np.linalg.norm(x); y = np.cross(o, x); V, K, T = [c + o * r], [col], []; n = 14
    for i, th in enumerate((0.3, 0.6, 0.9, 1.25, 1.6)):
        for j in range(n): a = j / n * 2 * math.pi; V.append(c + (o * math.cos(th) + (x * math.cos(a) + y * math.sin(a)) * math.sin(th)) * r); K.append(col * (1.0, 0.75, 0.3, 0.03, 0.01)[i])
    for j in range(n):
        T.append((0, 1 + j, 1 + (j + 1) % n))
        for i in range(4): a, b = 1 + i * n + j, 1 + i * n + (j + 1) % n; T += [(a, a + n, b + n), (a, b + n, b)]
    B.put(V, T, np.array(K), w, mat); V, T = [], []; N = 7
    for i in range(N):
        t = (i / (N - 1) - 0.5) * 2; h = 0.92 * t; q = wide * (1 - t * t) ** 0.6 + 0.01
        for s in (-1, 1): a, b = (s * q, h) if tall else (h * 0.8, s * q); e = np.array((0.0, 0, 0)) + o * math.sqrt(max(0.05, 1 - math.sin(a) ** 2 - math.sin(b) ** 2)) + x * math.sin(a) + y * math.sin(b); V.append(c + e * r * 1.05)
    for i in range(N - 1): a = i * 2; T += [(a, a + 1, a + 3), (a, a + 3, a + 2)]
    V = np.array(V); T = np.array(T); a, b, d = V[T[2]]; T = T if np.dot(np.cross(b - a, d - a), o) > 0 else T[:, ::-1]; B.put(V, T, C['black'], w, WET)
def rot(V, piv, a): c, s = math.cos(a), math.sin(a); V = np.array(V, float) - piv; return np.stack([V[:, 0], V[:, 1] * c - V[:, 2] * s, V[:, 1] * s + V[:, 2] * c], 1) + piv   # (about the x axis)
class After:   # (what is put in while this is open is turned afterwards: a jaw is modelled shut and stands open at rest)
    def __init__(s, f): s.f = f
    def __enter__(s): s.i = len(B.V)
    def __exit__(s, *a): B.V[s.i:] = [s.f(v) for v in B.V[s.i:]]
def smooth(W, T, n):   # (weights eased over the skin)
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); m = len(next(iter(W.values()))); c = np.bincount(E[:, 0], minlength=m) + 1e-9; return {k: _sm(w, E, c, m, n) for k, w in W.items()}
def _sm(w, E, c, m, n):
    for _ in range(n): w = 0.5 * w + 0.5 * np.bincount(E[:, 0], weights=w[E[:, 1]], minlength=m) / c
    return w

# ================ the lion's trunk and legs
def sided(p): return np.array([abs(p[0]), p[1], p[2]])
FL = [(J[f'Leg_L_F{i}'] * (1, 1, 1) + J[f'Leg_R_F{i}'] * (-1, 1, 1)) / 2 for i in (1, 2, 3, 4, 5)]; HL = [(J[f'Leg_L_B{i}'] + J[f'Leg_R_B{i}'] * (-1, 1, 1)) / 2 for i in ('', 1, 2, 3, 4, 5)]
def trunkW(y):   # (down the back: each bone from its own joint to the next, eased over it)
    K = [('hips', 26), ('spine2', -14), ('spine3', -46), ('spine4', -63), ('neck', -76), ('head', -90)]; W = {k: np.zeros_like(y) for k, _ in K}
    for (a, ya), (b, yb) in zip(K, K[1:]): m = (y <= ya) & (y > yb); t = sm(0.15, 0.85, (ya - y) / (ya - yb)); W[a] = np.where(m, 1 - t, W[a]); W[b] = np.where(m, t, W[b])
    W['hips'] = np.where(y > 26, 1, W['hips']); W['head'] = np.where(y <= -90, 1, W['head']); return W
def seg(P, a, b): q = b - a; t = np.clip(((P - a) @ q) / (q @ q), 0, 1); return np.linalg.norm(P - a - t[:, None] * q, axis=1)
def bodyW(V, T):
    y = V[:, 1]; W = trunkW(y); P = np.abs(V[:, :1]); P = np.concatenate([P, V[:, 1:]], 1); x, z = P[:, 0], P[:, 2]; left = V[:, 0] > 0
    for fore, L, nm in ((True, FL, 'F'), (False, HL, 'B')):
        if fore: k = sm(92, 60, z) * sm(12, 25, x) * sm(-14, -26, y) * sm(-90, -76, y); k = np.maximum(k, (z < 54) & (y < -15) & (x > 14))
        else: k = sm(104, 62, z) * sm(8, 22, x) * sm(2, 20, y); k = np.maximum(k, (z < 56) & (y > 10) & (x > 14))
        k = k.astype(float); D = np.stack([seg(P, L[i], L[i + 1]) - r for i, r in zip(range(2), (9, 6))] + [seg(P, L[2], L[-1]) - 5], 1); s = np.exp(-(D - D.min(1, keepdims=True)) * 0.55); s /= s.sum(1, keepdims=True)
        for q in list(W): W[q] = W[q] * (1 - k)
        for i, b in enumerate(('1', '2', '3') if fore else ('', '1', '2')):
            for sd, m in (('L', left), ('R', ~left)): W[f'Leg_{sd}_{nm}{b}'] = k * s[:, i] * m
    return smooth(W, T, 5)
def legs(f):
    for q in (0, 1): pass
    a, b, c, d, e = FL
    f.add(f.limb((26, -45, 84), b + (0, 1, 1), 14, 9.5), 8).add(f.ball((31.5, -37, 66), (9, 12, 16)), 7)          # (upper arm, triceps)
    f.add(f.limb(b + (0, 0, 2), b + (1, -3, -14), 10.4, 9), 5).add(f.limb(b + (1, -2, -12), c + (0, 1, 2), 8.6, 6), 5).add(f.ball(b + (0, 6.5, 2), (4.5, 4, 6)), 3)   # (forearm, elbow)
    f.add(f.limb((37, -53.5, 40), (38, -57, 17), 2.2, 1.7), 3).add(f.limb((34, -46, 40), (36, -47, 16), 2.4, 1.8), 3)   # (its tendons)
    f.add(f.ball(c + (0, -1, 1), (7.4, 7.6, 7)), 4).add(f.limb(c + (0, -1, -3), (39.7, -62, 8), 7, 7.2), 4)
    paw(f, 39.8, -63, 10.6, 13); a, b, c, d, e, g = HL
    f.add(f.ball((26, 37, 80), (13, 22, 28)), 9).add(f.limb((28, 33, 78), b + (0, -2, 1), 17, 11), 8).add(f.ball((33, 26, 62), (7, 9, 14)), 6)
    f.add(f.limb(b, c + (0, -1, 0), 10.6, 5.4), 6).add(f.ball((37, 50, 47), (6.4, 8, 13)), 5).add(f.limb((37.5, 58, 46), c + (0, 5, 2), 2.4, 2.6), 3)   # (shank, calf, the heel's tendon)
    f.add(f.ball(c + (0, 3, 0), (5, 5.6, 6.4)), 3).add(f.limb(c, d + (0, 0, 0), 5.8, 5.8), 4).add(f.limb(d, (43, 50, 7), 6.4, 6.4), 4); paw(f, 43.4, 47, 10, 12)
def paw(f, x, y, w, l):
    f.add(f.ball((x, y, 7.2), (w, l * 0.8, 6.6)), 4)
    for i in range(4): k = abs(i - 1.5); tx = x + (i - 1.5) * 5.1; ty = y - l * 0.86 + k * 1.8; f.add(f.ball((tx, ty, 5), (3.1, 6.2, 4.6)), 1.0).add(f.ball((tx, ty - 3.8, 6.2), (2.4, 2.8, 2.6)), 1.4)
def trunk():
    f = Form((0, -104, 0), (58, 84, 150), 1.0); fold = noise(f.x * 0.11 + 5, f.y * 0.11, f.z * 0.11) - 0.5
    f.add(f.ball((0, -27, 92), (29, 40, 35))).add(f.ball((0, -56, 86), (25, 21, 27)), 10).add(f.ball((0, 14, 99), (22.5, 36, 24)), 12).add(f.ball((0, 42, 98), (22, 25, 25)), 10)
    f.add(f.limb((0, -46, 97), (0, -92, 87), 25, 17), 10).add(f.limb((0, -44, 123), (0, 44, 117), 6, 5.5), 9).add(f.ball((9, -40, 116), (9, 17, 15)), 6)   # (neck, backbone, shoulder blades)
    f.add(f.ball((22, -48, 88), (12, 18, 26)), 9).add(f.ball((0, -66, 66), (14, 14, 13)), 9).add(f.ball((17, 40, 112), (8, 13, 9)), 7)   # (shoulder, breastbone, point of the hip)
    f.add(f.limb((0, 50, 93), J['tail2'] * (0, 1, 1), 19, 14.5), 10).add(f.limb(J['tail2'] * (0, 1, 1), J['tail3'] * (0, 1, 1), 14.5, 13), 6); legs(f)
    # (gaunt: the hollow of the flank and before the hip, the ribs, the knobs of the backbone, folds at the joints)
    f.cut(f.ball((29, 14, 84), (8, 13, 15)), 9)
    rib = np.sin((f.y + (f.z - 95) * 0.35) * 0.78) ** 2; on = sm(-32, -18, f.y) * sm(26, 10, f.y) * sm(62, 76, f.z) * sm(116, 102, f.z) * sm(10, 18, f.x); f.push((rib - 0.55) * 1.7 * on)
    f.push((np.sin(f.y * 0.72) ** 2 - 0.5) * 2.0 * sm(5.5, 1.5, f.x) * sm(108, 116, f.z) * sm(-30, -20, f.y) * sm(56, 44, f.y))
    f.push(np.sin((f.z * 1.25 + np.abs(f.y) * 0.3)) * 0.2 * sm(46, 50, f.z) * sm(66, 58, f.z) * sm(20, 28, f.x)); f.push(fold * 2.4 + (noise(f.x * 0.45, f.y * 0.16, f.z * 0.3) - 0.5) * 1.1)
    f.keep(-(f.z - 0.4)); V, T = f.skin(15000); x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]
    n1, n2 = noise(V[:, 0] * 0.07 + 9, y * 0.07, z * 0.07), noise(V[:, 0] * 0.5, y * 0.12, z * 0.35); k = np.clip((z - 66) / 62, 0, 1); K = mix(C['belly'][None], C['flank'][None], sm(0.0, 0.42, k)[:, None]); K = mix(K, C['back'], (sm(0.45, 0.95, k + (n1 - 0.5) * 0.4) * (z > 60))[:, None])
    leg = sm(58, 44, z); K = mix(K, C['flank'], leg[:, None] * 0.8); K = mix(K, C['soot'], (sm(34, 6, z) * 0.75)[:, None])   # (its feet black, as if it had walked through its own fires)
    K = mix(K, C['mane'], (sm(-20, -44, y + (n1 - 0.5) * 24) * sm(58, 70, z))[:, None]); K = mix(K, C['olive'] * 0.7, sm(52, 74, y + (n1 - 0.5) * 16)[:, None]); K *= (0.8 + 0.4 * n2)[:, None]
    scar = np.abs((y + 6) * 0.5 + (z - 96) + np.sin(y * 0.4) * 1.5); three = np.minimum(scar % 9, 9 - scar % 9); on = (V[:, 0] > 5) & (y > -16) & (y < 22) & (np.abs(z - 96 + (y + 6) * 0.5) < 13); K = np.where((on & (three < 1.0))[:, None], C['scar'], K)   # (three old claw marks on its left flank)
    W = bodyW(V, T); B.put(V, T, K, W, HIDE); return V, W
def claws():
    for sd in (-1, 1):
        for (x, y, l, nm) in ((39.8, -63, 13, 'F3'), (43.4, 47, 12, 'B2')):
            for i in range(4): k = abs(i - 1.5); tx = x + (i - 1.5) * 5.1; ty = y - l * 0.86 + k * 1.8 - 5.6; P = curve([(sd * tx, ty + 2, 6.4), (sd * tx, ty - 3, 6.6), (sd * (tx + (i - 1.5) * 0.3), ty - 7, 3.8), (sd * (tx + (i - 1.5) * 0.4), ty - 8.2, 0.6)], 6); tube(P, lambda i, a: 1.75 * (1.06 - i / 6) ** 0.7, 6, lambda i, a: mix(C['nose'], C['horn1'], i / 9), {f"Leg_{'L' if sd > 0 else 'R'}_{nm}": 1}, WET, (0.75, 1.2))

# ================ the lion's head. s ahead of (y -84), u over (z 86)
HY, HZ = -84.0, 86.0; hw = lambda s, u, x=0: np.array((x, HY - s, HZ + u), float); H1, M1 = {'head': 1}, {'mouth': 1}; HP = J['mouth'] * (0, 1, 1)
lipL = lambda s: -7.4 - 1.6 * sm(30, 44, s) + 2.0 * sm(26, 12, s) + 1.3 * np.exp(-((s - 47) / 3.5) ** 2)
def lion():
    f = Form((0, -140, 56), (27, -66, 116), 0.55); s, u, x = HY - f.y, f.z - HZ, f.x; b = lambda c, r: f.ball(hw(c[0], c[1], c[2]), (r[2], r[0], r[1])); l = lambda p, q, a, e, **k: f.limb(hw(*p), hw(*q), a, e, **k)
    f.add(b((7, 5, 0), (15, 12.5, 13.5))).add(l((0, 1, 0), (-16, 3, 0), 16, 18), 6).add(l((13, 7.6, 0), (43, 2.4, 0), 8.6, 5.6, flat=(1.22, 1, 0.86)), 5)              # (skull, neck, the long flat bridge of its nose)
    f.add(b((34, -2.4, 0), (14, 9.4, 10.6)), 4).add(b((41.5, -4.4, 5.6), (7.8, 6.2, 6.4)), 2.2).add(b((48.2, 2.6, 0), (2.6, 2.0, 5.4)), 1.0).add(b((48.6, 0.4, 2.6), (2.6, 2.3, 2.8)), 0.9)             # (muzzle, whisker pads, nose)
    f.add(l((16, -1, 11), (27, -3.4, 8.8), 5.2, 3.0), 3.5).add(b((8, -8, 11.5), (10, 9, 6.4)), 5).add(l((28.5, 7.4, 3.0), (19, 8.8, 12.0), 1.9, 2.6), 2.6)   # (cheekbone, the muscle of the jaw, the brow)
    f.cut(b((25.2, 4.4, 9.0), (4.2, 2.5, 3.9)), 1.4).cut(l((32, 2.6, 6.8), (22, -5.5, 12), 1.0, 1.4), 3).cut(l((46.5, 9.2, 0), (24, 11.4, 0), 0.9, 1.0), 4)     # (the sunk eye, the hollow under the cheekbone, a furrow between the brows)
    f.cut(l((50.6, 1.7, 2.6), (47.6, 0.9, 4.2), 1.15, 0.7), 0.7).cut(l((51.5, -0.6, 0), (49.6, -7, 0), 0.55, 0.45), 0.8)                              # (nostrils, the split of the lip)
    # (the snarl: folds running back and up from the lip over its muzzle)
    on = sm(24, 30, s) * sm(46, 41, s) * sm(2.5, 5.5, x) * sm(-7, -3, u); f.push(np.sin((s * 0.62 + u * 1.15) * 1.25) * 0.75 * on)
    f.push(np.sin(s * 1.5 + np.sin(x) * 0.5) * 0.4 * sm(26, 30, s) * sm(43, 39, s) * sm(5, 2, x) * (u > 0)); f.push((noise(x * 0.5, s * 0.18, u * 0.5) - 0.5) * 0.8)
    f.add(b((0, 15.0, 14.2), (2.8, 5.4, 4.8)), 2).cut(b((3.2, 15.6, 14.8), (3.0, 4.0, 3.3)), 0.8)                                                     # (its round ears)
    f.cut(np.maximum((u - lipL(s)) * 0.95, 11 - s), 0.5).cut(b((30, -8.6, 0), (19, 4.6, 5.6)), 0.8)                                                  # (the mouth: all that lies under the lip, and the arch of its roof)
    V, T = f.skin(10000); y, z = HY - V[:, 1], V[:, 2] - HZ; ax = np.abs(V[:, 0]); n = noise(V[:, 0] * 0.6, y * 0.2, z * 0.6); K = mix(C['flank'], C['back'], sm(2, 12, z)[:, None]) * (0.78 + 0.44 * n)[:, None]
    K = mix(K, C['pale'] * 0.9, (sm(27, 38, y) * sm(1, -4, z))[:, None]); K = mix(K, C['mane'], (sm(9, -3, y + n * 4) * 0.9)[:, None]); K = mix(K, C['soot'], (np.exp(-(((y - 24.5) / 6) ** 2 + ((z - 4.4) / 4) ** 2 + ((ax - 9) / 4.5) ** 2)) * 1.0)[:, None])
    K = mix(K, C['soot'], (np.exp(-(((ax - 6.8 + (y - 32) * 0.18) / 1.3) ** 2)) * sm(22, 26, y) * sm(42, 36, y) * sm(0, 3, z) * 0.55)[:, None]); K = np.where(((y > 46.6) & (z > -1.6) & (ax < 6.4))[:, None], C['nose'], K)   # (the dark run of a tear beside its nose; the nose black)
    lip = np.exp(-((z - lipL(y)) / 0.9) ** 2) * (y > 10); K = mix(K, C['nose'], lip[:, None]); inn = (y > 10.5) & (z > lipL(y) - 0.1) & (z < lipL(y) + 5) & (ax < 7.4 - 0.0 * y) & (((y - 30) / 19.6) ** 2 + (ax / 6.2) ** 2 < 1) & (z < -3.4); K = np.where(inn[:, None], mix(C['gum'], C['dark'], (0.5 + 0.5 * np.sin(y * 2.2))[:, None] * 0.6), K)
    spot = (np.sin(y * 1.9) * np.sin(z * 2.1) > 0.72) & (y > 35) & (y < 45) & (ax > 5) & (z < -1.5); K = np.where(spot[:, None], C['soot'], K); B.put(V, T, K, trunkW(V[:, 1]) if False else H1, HIDE)
    for sd in (-1, 1): eye(hw(24.2, 4.2, sd * 8.5), (sd * 0.55, -1, 0.02), 2.25, H1, C['amber'], EYEL, 1, 0.2)
    # (its teeth: the long canines, six small ones between, the shearing ones behind)
    for sd in (-1, 1):
        tooth(hw(42.3, -7.2, sd * 5.2), (sd * 0.1, -0.12, -1), 10.5, 1.75, (0, 0.16, 0), H1, 8)
        for i in range(3): tooth(hw(46.6 - i * 0.7, -7.2, sd * (0.9 + i * 1.35)), (0, -0.1, -1), 2.4 + i * 0.7, 0.75, (0, 0.1, 0), H1, 5)
        for i in range(4): tooth(hw(36.5 - i * 4.4, -6.6 + i * 0.35, sd * (6.6 + i * 0.75)), (0, 0, -1), 3.6 + (i == 2) * 1.4, 1.5, (0, 0.12, 0), H1, 5)
    op = lambda V: rot(V, HP, 0.42)
    with After(op):
        f = Form((0, -140, 48), (24, -74, 90), 0.55); s, u, x = HY - f.y, f.z - HZ, f.x
        f.add(l((8, -11, 10.4), (38, -13.6, 5.2), 4.6, 4.0)).add(b((41.5, -13.2, 0), (6.4, 5.4, 7.0)), 3).add(b((26, -14.6, 0), (19, 3.6, 8.6)), 3).add(b((43, -16.4, 0), (4, 3, 4)), 2.5).push((noise(x * 0.5, s * 0.2, u * 0.5) - 0.5) * 0.8)
        f.keep(u - (lipL(s) - 0.5), 0.6).cut(b((29, -9.4, 0), (15.5, 3.2, 5.4)), 0.8); V, T = f.skin(3400); y, z = HY - V[:, 1], V[:, 2] - HZ; ax = np.abs(V[:, 0]); n = noise(V[:, 0] * 0.6, y * 0.2, z * 0.6); K = np.broadcast_to(C['pale'] * 0.8, V.shape) * (0.75 + 0.5 * n)[:, None]; K = mix(K, C['mane'], sm(26, 12, y)[:, None])
        K = mix(K, C['nose'], np.exp(-((z - lipL(y) + 0.8) / 1.0) ** 2)[:, None]); inn = (((y - 29) / 16.5) ** 2 + (ax / 6.1) ** 2 < 1) & (z > -13.5); K = np.where(inn[:, None], C['gum'], K); B.put(V, T, K, M1, HIDE)
        for sd in (-1, 1):
            tooth(hw(44.2, -9.8, sd * 4.2), (sd * 0.12, -0.16, 1), 7.8, 1.45, (0, 0.14, 0), M1, 8)
            for i in range(3): tooth(hw(46.2 - i * 0.5, -10, sd * (0.7 + i * 1.05)), (0, -0.1, 1), 1.9, 0.6, (0, 0.05, 0), M1, 5)
            for i in range(4): tooth(hw(36 - i * 4.4, -9.2 + i * 0.4, sd * (5.6 + i * 0.75)), (0, 0, 1), 3.2, 1.35, (0, 0.1, 0), M1, 5)
        for i in range(26): a = (i / 25 - 0.5) * 2; q = hw(43 - abs(a) * 17, -16.6 + abs(a) * 2, a * 9.4); lock(q, (a * 0.35, 0.35 + random.uniform(-0.15, 0.15), -1), random.uniform(10, 16) * (1.15 - 0.3 * abs(a)), 3.6, M1, C['mane'], mix(C['tip'], C['mane'], random.random() * 0.7), droop=0.1, curl=random.uniform(-0.2, 0.2), up=(0, -1, 0))   # (the tuft of its chin)
    # (its tongue, on the pack's own bones: a tapering strap with a groove down it)
    tn = ['tongue', 'tongue2', 'tongue3', 'tongue4', 'tongue5', 'tongue6']; P = op(np.array([hw(s0, -11.2 + 1.3 * math.sin((s0 - 12) / 30 * math.pi), 0) for s0 in np.linspace(13, 41.5, 13)])); tw = lambda i: {'mouth': 1} if i < 3 else {tn[min(5, i // 2 - 1)]: 0.6, 'mouth': 0.4}
    tube(P, lambda i, a: (4.5 * (1 - (i / 13) ** 3.2)) * (0.8 + 0.2 * abs(math.cos(a))), 10, lambda i, a: C['flesh'] * (0.75 + 0.35 * abs(math.cos(a))), tw, WET, (1, 0.34))
    gape(lambda k: hw(10.6 + k * 4.5, lipL(10.6 + k * 4.5) + 0.3, 10.4 - k * 0.9), lambda k: op(hw(10.6 + k * 4.5, lipL(10.6 + k * 4.5) - 0.8, 10.0 - k * 0.9)[None])[0], 'head', 'mouth')
# the skin of a gape, from the one lip to the other at the back of the mouth: it stretches as the jaw opens, and is ragged at its edge
def gape(U, L, a, b):
    for sd in (-1, 1):
        for inn in (0, 1):
            V, T, wa = [], [], []
            for j in range(5):
                t = j / 4; pull = 1 - 0.75 * math.sin(t * math.pi)
                for i in range(4): k = i / 3 * pull; p = mix(U(k), L(k), t) * 1.0; p[0] -= inn * 0.5 + 0.8 * math.sin(t * math.pi); V.append((p[0] * sd, p[1], p[2])); wa.append(1 - t)
            for j in range(4):
                for i in range(3): q = j * 4 + i; T += [(q, q + 1, q + 5), (q, q + 5, q + 4)]
            V = np.array(V); T = np.array(T); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]).sum(0)[0] * sd; T = T if (n > 0) != bool(inn) else T[:, ::-1]; wa = np.array(wa); B.put(V, T, C['gum'] if inn else C['soot'], {a: wa, b: 1 - wa}, WET)

# ================ hair: the mane in layers from the brow back over the shoulders and down its breast, each lock planted in the hide and going with it
def planter(V, W):   # (where a ray at the hide lands, and what weights are there)
    from mathutils.bvhtree import BVHTree
    kd = KDTree(len(V)); [kd.insert(Vector(p), i) for i, p in enumerate(V)]; kd.balance(); return lambda p: {k: w[kd.find(Vector(p))[1]] for k, w in W.items() if w[kd.find(Vector(p))[1]] > 0.03}
def mane(bodyV, bodyWt):
    from mathutils.bvhtree import BVHTree
    P = np.concatenate(B.V[:HEADS[-1] + 1]); T = np.concatenate(B.T[:HEADS[-1] + 1]); t = BVHTree.FromPolygons([Vector(p) for p in P], T.tolist()); w1 = planter(bodyV, bodyWt); first = len(B.V)
    def w0(p):   # (the trunk's bones only: a leg going under it takes no hair with it)
        w = w1(p); leg = sum(v for k, v in w.items() if k.startswith('Leg_')); w = {k: v for k, v in w.items() if not k.startswith('Leg_')}; b = 'spine3' if p[1] < -20 else 'hips'; w[b] = w.get(b, 0) + leg; return w
    rows = [(-97, 92, 10, 1.5, 34), (-92, 92, 17, 1.25, 36), (-86, 91, 25, 0.95, 36), (-79, 91, 31, 0.75, 36), (-71, 91, 35, 0.6, 36), (-62, 92, 38, 0.5, 34), (-53, 94, 39, 0.42, 32), (-43, 97, 37, 0.38, 29), (-33, 101, 31, 0.34, 22)]
    for r, (y, zc, L, out, n) in enumerate(rows):
        for i in range(n):
            a = (i + (r % 2) * 0.5 + random.uniform(-0.3, 0.3)) / n * 2 * math.pi; d = np.array((math.sin(a), 0, math.cos(a))); top = max(0, math.cos(a)); low = max(0, -math.cos(a))
            if r < 3 and low > (0.1, 0.35, 0.6)[r]: continue                                       # (clear of the jaw)
            if r > 5 and low > 0.15: continue
            h = t.ray_cast(Vector(np.array((0, y, zc)) + d * 70), Vector(-d), 70)
            if not h[0]: continue
            p = np.array(h[0]) - d * 1.5; y1 = y + random.uniform(-3, 3); lay = np.array((d[0] * out, 0.95, d[2] * out + 0.1 + (0.25 if r == 0 else 0))); long = L * random.uniform(0.75, 1.25) * (1 + 0.25 * low); drp = 0.16 + 0.55 * (1 - top) if r > 1 else 0.14
            c1 = mix(mix(C['mane'], C['tip'], random.random() ** 1.3), C['ash'], (random.random() < 0.12) * 0.6); lock(p, lay, long, random.uniform(6.4, 10) * (0.62 if r == 0 else 0.8 if r == 1 else 1), w0(p) if y > -88 else {'head': 1}, C['root'], c1, droop=drp, curl=random.uniform(-0.22, 0.22), thick=0.42, seg=5, up=d)
    for i in range(26):                                                              # (a crest between its ears, swept back)
        x = random.uniform(-9, 9); p = hw(random.uniform(-2, 13), 15.0 - abs(x) * 0.25, x); lock(p, (x * 0.05, 0.8, 0.8), random.uniform(13, 20), 5.5, H1, C['root'], mix(C['mane'], C['tip'], random.random()), droop=0.35, curl=random.uniform(-0.2, 0.2))
    for i in range(46):                                                              # (the fall of it under its throat and down its breast)
        a = random.uniform(-1, 1); y = random.uniform(-90, -62); h = t.ray_cast(Vector((a * 17, y, 20)), Z, 90)
        if h[0]: p = np.array(h[0]) + (0, 0, 1.5); lock(p, (a * 0.25, 0.42, -1), random.uniform(17, 30), random.uniform(5, 7.5), w0(p), C['root'], mix(C['mane'], C['tip'], random.random() * 0.8), droop=0.15, curl=random.uniform(-0.25, 0.25), up=(0, -1, 0))
    for i in range(20):                                                              # (thin hair along the backbone, behind the goat)
        y = 16 + i * 2.3; h = t.ray_cast(Vector((random.uniform(-3, 3), y, 200)), -Z, 200)
        if h[0]: lock(np.array(h[0]) - (0, 0, 1), (random.uniform(-0.3, 0.3), 1, 0.55), random.uniform(8, 13), 4.2, w0(h[0]), C['root'], C['back'], droop=0.3)
    for i in range(54):                                                              # (the ruff where the goat comes out of its back)
        a = i / 54 * 2 * math.pi * 3; k = 15 + (i % 3) * 3.4; d = np.array((math.sin(a), math.cos(a) * 1.1, 0)); q = np.array((0, -6, 0)) + d * k; h = t.ray_cast(Vector((q[0], q[1], 131)), -Z, 60)
        p = np.array(h[0]) if h[0] else np.array((q[0], q[1], 122)); lock(p - (0, 0, 1), d * 0.8 + (0, 0.25, 0.75 - (i % 3) * 0.2), random.uniform(13, 20), 6, w0(p), C['root'], mix(C['goat2'], C['tip'], random.random()), droop=0.45, up=d)

# ================ the goat: its neck, and its head in a frame of its own (s ahead, u up), tilted on the end of it
NK = [J['goat1'], J['goat2'], J['goat3'], J['goatHead']]; GF = np.array((0, -37.0, -14)); GF /= np.linalg.norm(GF); GU = np.array((0, GF[2], -GF[1])); G1, GJ1 = {'goatHead': 1}, {'goatJaw': 1}; GK = 1.12
def gto(V): V = np.asarray(V, float); return NK[3] + (V[:, :1] * (1, 0, 0) + (-V[:, 1:2]) * GF + V[:, 2:] * GU) * GK      # (from its own frame, looking along -y, to where it stands)
gp = lambda s, u, x=0: np.array((x, -s, u), float)
def goat():
    K0 = curve([NK[0] - (0, -4, 8), NK[0], NK[1], NK[2], NK[3]], 20); f = Form((0, -52, 104), (24, 24, 196), 0.8); R = [17.5, 16.6, 13.6, 11.2, 9.6]; rr = lambda t: np.interp(t * 4, range(5), R)
    for i in range(20): f.add(f.limb(K0[i], K0[i + 1], rr(i / 20), rr((i + 1) / 20), flat=(0.82, 1, 1)), 3)
    f.push((noise(f.x * 0.5, f.y * 0.4, f.z * 0.14) - 0.5) * 2.2); V, T = f.skin(2400); t = np.array([np.argmin(np.linalg.norm(K0 - p, axis=1)) / 20 for p in V]); n = noise(V[:, 0] * 0.6, V[:, 1] * 0.5, V[:, 2] * 0.15)
    def nw(t): W = {k: np.zeros_like(t) for k in ('spine2', 'goat1', 'goat2', 'goat3')}; q = [('spine2', 0.12), ('goat1', 0.38), ('goat2', 0.62), ('goat3', 0.88)]; ix = np.interp(t, [a for _, a in q], range(4)); return {k: np.clip(1 - np.abs(ix - i), 0, 1) for i, (k, _) in enumerate(q)}
    B.put(V, T, mix(C['goat'], C['goat2'], n[:, None]), smooth(nw(t), T, 6), HIDE)
    for i in range(190):                                                             # (its neck shaggy, longest at the throat and down the ridge)
        t0 = random.uniform(0.2, 0.97); a = random.uniform(0, 2 * math.pi); j = t0 * 20; c = K0[int(j)] + (K0[min(20, int(j) + 1)] - K0[int(j)]) * (j % 1); d, x, y = frame(K0, int(j)); o = np.array((math.cos(a), 0, 0)) + np.cross(d, (1, 0, 0)) * math.sin(a); rim = abs(math.sin(a)) ** 2; p = c + o * rr(t0) * (0.8 if abs(math.cos(a)) > 0.7 else 0.96)
        w = {k: float(v[0]) for k, v in nw(np.array([t0])).items() if v[0] > 0.02}; lock(p - o * 1.0, o * 0.55 - d * 0.9, random.uniform(8, 13) * (1 + 0.7 * rim), random.uniform(3.6, 5.6), w, C['nose'], mix(C['goat'], C['grey'], random.random() ** 2 * 0.8), droop=0.25, curl=random.uniform(-0.2, 0.2), up=o)
    with After(gto):
        f = Form((0, -52, -20), (16, 14, 18), 0.45); s, u, x = -f.y, f.z, f.x; b = lambda c, r: f.ball(gp(*c), (r[2], r[0], r[1])); l = lambda p, q, a, e, **k: f.limb(gp(*p), gp(*q), a, e, **k); lip = lambda s: -6.3 - 1.4 * sm(24, 40, s) + 0.9 * sm(20, 12, s)
        f.add(b((4, 1.5, 0), (11, 9.2, 8.2))).add(b((11, 5, 0), (8, 6.2, 6.8)), 4).add(l((12, 3.4, 0), (37, -1.4, 0), 7.0, 4.8), 4).add(l((-8, -1, 0), (2, 0, 0), 9.4, 9), 4).add(b((9, -4.6, 5), (9, 6.4, 3.6)), 4)
        f.add(b((14.5, 3.7, 6.2), (4.6, 4.0, 3.3)), 2.2).add(l((10.5, 7.3, 6.4), (18.5, 6.6, 7.2), 1.6, 1.3), 1.4).add(b((38, -4.0, 0), (7, 5.4, 5.6)), 3).add(b((41, -5, 2.5), (3.4, 2.8, 2.6)), 1.5)
        f.cut(l((20, -1.5, 8.2), (32, -3.4, 6), 1.9, 1.4), 3.5).cut(b((15.2, 3.6, 9.4), (2.7, 2.3, 1.5)), 0.8).cut(l((44.4, -2.2, 2.4), (41.2, -1.2, 3.7), 0.9, 0.5), 0.6).push((noise(x * 0.6, s * 0.25, u * 0.6) - 0.5) * 0.7)
        f.push(np.sin(s * 1.5) * 0.3 * sm(26, 29, s) * sm(38, 36, s) * (u > -3)); f.cut(np.maximum((u - lip(s)) * 0.97, 13 - s), 0.4).cut(b((27, -7.4, 0), (15, 3, 3.2)), 0.6); V, T = f.skin(4600)
        y, z, ax = -V[:, 1], V[:, 2], np.abs(V[:, 0]); n = noise(V[:, 0] * 0.6, y * 0.25, z * 0.6); K = mix(C['goat'], C['goat2'], n[:, None]); K = mix(K, C['grey'], (sm(30, 38, y) * 0.75 + np.exp(-((ax - 6) / 1.6) ** 2) * sm(16, 20, y) * sm(34, 26, y) * 0.4)[:, None]); K = mix(K, C['nose'], (np.exp(-((z - lip(y)) / 0.6) ** 2) * (y > 12) + np.exp(-(((y - 15) / 4.5) ** 2 + ((z - 3.6) / 3) ** 2)) * (ax > 5) * 0.8)[:, None].clip(0, 1))
        inn = (((y - 27) / 15.5) ** 2 + (ax / 3.7) ** 2 < 1) & (z < -4) & (z > -9); K = np.where(inn[:, None], C['gum'], K); B.put(V, T, K, G1, HIDE)
        for sd in (-1, 1):
            eye(gp(14.9, 3.7, sd * 7.5), (sd * 1, -0.24, 0.05), 2.5, G1, C['gold'], EYEG, 0, 0.3)
            for i in range(5): tooth(gp(30 - i * 3.4, -5.6, sd * (3.2 + i * 0.35)), (0, 0, -1), 2.3, 1.2, (0, 0, 0), G1, 5)
            # (the horns: knobbed along their front, thick at the brow, swept up, back and out)
            HN = curve([gp(4, 6, sd * 3.6), gp(4.5, 16, sd * 5.4), gp(-2, 30, sd * 9.5), gp(-15, 40, sd * 15.5), gp(-31, 41, sd * 22.5), gp(-44, 33, sd * 29), gp(-49, 22, sd * 32)], 44)
            tube(HN, lambda i, a: (5.7 * (1.02 - i / 44) ** 0.72 + 0.25) * (1 + (0.24 * max(0, math.sin(a)) + 0.09) * (max(0, math.cos(i * math.pi / 2.0)) if i < 36 else 0)), 12, lambda i, a: mix(C['horn0'], C['horn1'], min(1, 0.2 + 0.5 * (i % 4 == 0) + i / 70)) * (0.8 + 0.3 * random.random()), G1, WET, (0.74, 1.15))
            E = curve([gp(3, 3, sd * 7), gp(0, 3.2, sd * 13), gp(-5, 0, sd * 19), gp(-9, -5, sd * 22)], 8); tube(E, lambda i, a: 3.6 * math.sin(min(1, (i + 1.6) / 9.5) * math.pi) ** 0.8 + 0.1, 8, lambda i, a: mix(C['goat2'], C['gum'] * 0.7, 0.8 * (math.sin(a) < -0.3)), G1, HIDE, (1, 0.28))
        gj = gp(4.6 * 1.0, -7.2) * 1.0; gop = lambda V: rot(V, np.array((0, -gj[1] * -1, gj[2])), 0.3)
        with After(gop):
            f = Form((0, -50, -26), (12, 4, 0), 0.45); s, u, x = -f.y, f.z, f.x; f.add(l((5, -9, 5.4), (36, -10.2, 2.3), 3.7, 2.7)).add(b((37.5, -9.6, 0), (4.6, 3, 3.9)), 2).add(b((22, -10.6, 0), (17, 2.6, 4.4)), 2).push((noise(x * 0.6, s * 0.25, u * 0.6) - 0.5) * 0.6).keep(u - (lip(s) - 0.35), 0.4).cut(b((26, -7.4, 0), (13, 2, 2.9)), 0.6)
            V, T = f.skin(1500); y, z, ax = -V[:, 1], V[:, 2], np.abs(V[:, 0]); n = noise(V[:, 0] * 0.6, y * 0.25, z * 0.6); K = mix(mix(C['goat'], C['goat2'], n[:, None]), C['grey'], (sm(30, 38, y) * 0.6)[:, None]); inn = (((y - 26) / 13.6) ** 2 + (ax / 3.4) ** 2 < 1) & (z > -10); K = np.where(inn[:, None], C['gum'], K); B.put(V, T, K, GJ1, HIDE)
            for i in range(8): xx = (i - 3.5) * 0.72; tooth(gp(39.4 - abs(xx) * 0.5, -8.4, xx), (0, -0.5, 1), 2.2, 0.55, (0, 0, 0), GJ1, 5)
            for sd in (-1, 1):
                for i in range(5): tooth(gp(29 - i * 3.4, -7.8, sd * (2.9 + i * 0.35)), (0, 0, 1), 2.0, 1.1, (0, 0, 0), GJ1, 5)
            tube(curve([gp(10, -8.6), gp(20, -7.8), gp(30, -7.9), gp(36, -8.0)], 8), lambda i, a: 2.6 * (1.05 - (i / 8) ** 3), 8, lambda i, a: C['flesh'] * 0.7, GJ1, WET, (1, 0.35))
            for i in range(30): a = random.uniform(-1, 1); q = gp(random.uniform(25, 38), -12, a * 2.6); lock(q, (a * 0.12, 0.25, -1), random.uniform(13, 23), 3.4, GJ1, C['nose'], mix(C['goat2'], C['grey'], random.random()), droop=0.05, curl=random.uniform(-0.15, 0.15), up=(0, -1, 0))   # (its beard)

# ================ the serpent: down the tail's bones, then its head (its frame: s ahead along +y, u up)
SO = J['snakeHead'] * (0, 1, 1); TB = [J[f'tail{i}'] * (0, 1, 1) for i in range(1, 12)] + [SO]; sto = lambda V: SO + np.asarray(V, float) * (-1, -1, 1); S1, SJ1, SF, ST = {'snakeHead': 1}, {'snakeJaw': 1}, {'snakeFang': 1}, {'snakeTongue': 1}
srad = lambda t: np.interp(t, [0, 0.08, 0.2, 0.45, 0.7, 0.86, 0.95, 1.0], [17, 15.4, 13.6, 14.2, 13.4, 11, 9.4, 9.2])
def tailW(t):   # (t: how far down the tail, 0 to 1 by its bones)
    q = t * 11 - 0.5; W = {}
    for i in range(12): v = max(0.0, 1 - abs(min(max(q, 0), 11) - i)); n = f'tail{i + 1}' if i < 11 else 'snakeHead'; W.update({n: v} if v > 0 else {})
    return W
def serpent():
    N = 96; P = curve(TB, N); 
    for _ in range(12): P[1:-1] = (P[:-2] + P[2:] + 2 * P[1:-1]) / 4                  # (the bones' line eased)
    P = np.concatenate([P, [SO + (0, 6, 0)]]); n = 20; T0 = lambda i: min(1, i / N); skinUnder = lambda i, a: (frame(P, i)[2] * math.sin(a))[2] < 0   # (the bare skin, seen only where a tight bend parts the plates of its belly)
    tube(P, lambda i, a: srad(T0(i)) * 0.95, n, lambda i, a: mix(C['zig'], C['plate'], 0.55 if abs(math.sin(a)) > 0.6 and skinUnder(i, a) else 0.12), lambda i: tailW(T0(i)), SCALE, (1, 0.93))
    # (its scales, each a keeled kite laid over the one behind, in rows that interlock; the belly's one broad plate to a row)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:N + 1], axis=0), axis=1))]); y0 = 9.0; row = 0; V, T, K, WW = [], [], [], []; per = 19
    at = lambda q: (np.array([np.interp(q, L, P[:N + 1, i]) for i in range(3)]), frame(P, int(np.interp(q, L, range(N + 1)))), np.interp(q, L, np.linspace(0, 1, N + 1)))
    q = y0
    while q < L[-1] + 1.5:
        c, (d, x, y), t = at(min(q, L[-1])); c = c + d * max(0, q - L[-1]); x = np.array((1.0, 0, 0)); y = np.cross(x, d); y = y if y[2] > 0 else -y; r = srad(t); W = tailW(t); ln = 3.35 * r / 12.5 + 0.6; arc = (2 * math.pi - 1.5) / per; phase = (q / 27) % 1; zz = abs(phase - 0.5) * 4 - 1
        O = lambda a, k, f: c + (x * math.sin(a) + y * math.cos(a) * 0.93) * r * k - d * f
        for i in range(-(per // 2) - 1, per // 2 + 2):
            a = (i + (row % 2) * 0.5) * arc
            if abs(a) > math.pi - 0.72: continue
            h = arc * 0.62; m = len(V); jit = 0.85 + 0.3 * random.random(); up = abs(a)
            mid = abs(a / arc - zz * 1.9); dk = mid < 2.1; edge = 2.1 <= mid < 3.0; side = (i + row // 6) % 5 == 0 and 1.55 < up < 2.0                      # (the zigzag, pale along its edge; a blotch low on each flank)
            base = C['zig'] if dk or side else mix(C['olive2'], C['plate'], 0.35) if edge else mix(C['olive'], C['plate'], sm(1.5, 2.4, up) * 0.55); base = base * jit
            V += [O(a, 0.985, -ln * 0.9), O(a - h, 1.0, ln * 0.35), O(a + h, 1.0, ln * 0.35), O(a, 1.075, ln * 0.35), O(a, 1.105, ln * 1.55), O(a - h * 0.62, 1.05, ln * 1.1), O(a + h * 0.62, 1.05, ln * 1.1)]
            K += [base * 0.35, base * 0.7, base * 0.7, base * 1.25, base * 1.5, base * 0.95, base * 0.95]; WW += [W] * 7; T += [(m, m + 3, m + 1), (m, m + 2, m + 3), (m + 1, m + 3, m + 5), (m + 3, m + 4, m + 5), (m + 3, m + 2, m + 6), (m + 3, m + 6, m + 4)]
        m = len(V); jit = 0.85 + 0.25 * random.random(); A0 = math.pi - 0.86
        for i in range(7): a = A0 + i / 6 * (2 * math.pi - 2 * A0); b = mix(C['plate'], C['plate2'], (random.random() < 0.3) * 0.7) * jit; V += [O(a, 0.99, -ln * 1.6), O(a, 1.06, ln * 1.5 + 0.7 * math.cos((i - 3) * 0.5))]; K += [b * 0.55, b * 1.1]; WW += [W] * 2
        for i in range(6): e = m + i * 2; T += [(e, e + 1, e + 3), (e, e + 3, e + 2)]
        row += 1; q += ln * 1.0
    V = np.array(V); T = np.array(T); cen = V[T].mean(1); nr = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ax = P[np.argmin(((cen[:, None, :] - P[None, ::4]) ** 2).sum(2), 1) * 4]; fl = (nr * (cen - ax)).sum(1) < 0; T[fl] = T[fl][:, ::-1]
    names = {k for w in WW for k in w}; B.put(V, T, np.array(K), {k: np.array([w.get(k, 0) for w in WW]) for k in names}, SCALE)
SLIP = lambda s: -3.2 - 1.6 * sm(34, 14, s) + 0.9 * sm(14, 7, s) + 0.5 * np.exp(-((s - 59) / 3) ** 2)   # (its lip: down at the cheek and up at the corner, a viper's mean smile)
def serpentHead():
    with After(sto):
        f = Form((0, -68, -17), (25, 16, 21), 0.42); s, u, x = -f.y, f.z, f.x; b = lambda c, r: f.ball(gp(*c), (r[2], r[0], r[1])); l = lambda p, q, a, e, **k: f.limb(gp(*p), gp(*q), a, e, **k)
        f.add(l((-5, -0.2, 0), (6, 0, 0), 8.8, 9.8, flat=(1, 1, 0.94))).add(b((19, 2.0, 0), (19, 8.6, 12)), 5).add(b((15.5, 0.2, 11.6), (14.5, 7.8, 8.6)), 5)       # (neck, skull, the great glands of its venom)
        f.add(l((28, 1.6, 0), (54, 0.4, 0), 9.4, 6.4, flat=(1, 1, 0.86)), 5).add(b((54.5, 0.2, 0), (6.4, 5.6, 7.6)), 2.5).add(l((30, 6.6, 9.4), (57, 4.2, 5.0), 1.7, 1.2), 1.8)  # (snout, blunt; the sharp edge from brow to nose)
        f.add(l((27, 7.6, 9.8), (40, 7.2, 10.2), 2.2, 1.6, flat=(1.5, 1, 0.7)), 1.6)                                                                      # (the shield over its eye)
        f.cut(l((22, 10.8, 0), (50, 7.4, 0), 1.6, 1.2), 5).cut(b((36, 4.0, 12.4), (3.5, 2.7, 2.7)), 1.0).cut(b((46.6, 1.2, 9.6), (1.9, 1.5, 1.7)), 0.7).cut(b((58.8, 2.0, 5.2), (1.2, 1.0, 1.2)), 0.5)   # (the dip between the brows, the eye, the pit it feels heat with, the nostril)
        f.add(f.chain([gp(56, 4, 0), gp(60, 8.4, 0), gp(60.8, 11.4, 0), gp(60, 14, 0)], [3.2, 2.3, 1.5, 0.4], flat=(0.85, 1, 1)), 2.0)                            # (the horn on its nose)
        # (its skin: small scales over the crown, growing towards the neck; a row of tall ones along the lip)
        g = 0.36 - 0.0022 * s; d, _ = cells(np.where(u > 3.5 + 0 * x, x, u + 20) * g * 1.15, s * g); top = sm(-2.4, -0.6, u - SLIP(s)) * sm(-1, 1.2, u - SLIP(s) - 3.4) * sm(62, 57, s); f.push((np.minimum(d, 0.34) - 0.17) * 3.0 * top)
        lab = np.abs(((s + 1.2 * np.clip(u, -5, 0)) / 4.1) % 1 - 0.5) * 2; f.push((0.35 - sm(0.72, 1.0, lab)) * 0.8 * sm(-0.6, 0.4, u - SLIP(s)) * sm(4.2, 3.2, u - SLIP(s)) * sm(8, 11, s))
        f.cut(np.maximum((u - SLIP(s)) * 0.98, 8 - s), 0.4).cut(b((33, -3.6, 0), (24.5, 3.4, 8.4)), 0.7).add(np.maximum(np.maximum(b((42, -1.6, 7.0), (15, 2.6, 3.2)), SLIP(s) - u), 0 * u - 9), 1.0); f.push(np.where((u < 0.6) & (x < 7) & (s > 12), np.sin(s * 1.7) * 0.28, 0))
        V, T = f.skin(12000); y, z, ax = -V[:, 1], V[:, 2], np.abs(V[:, 0]); g = 0.36 - 0.0022 * y; d, idn = cells(np.where(z > 3.5, ax, z + 20) * g * 1.15, y * g); n = noise(ax * 0.2, y * 0.2, z * 0.2 + 7)
        K = mix(C['olive'], C['olive2'], idn[:, None] * 0.8) * (0.75 + 0.5 * n)[:, None] * (0.45 + 0.8 * sm(0.02, 0.3, d))[:, None]; K = mix(K, C['lip'] * (0.8 + 0.3 * n)[:, None], (sm(4.4, 2.6, z - SLIP(y)) * (z > SLIP(y) - 0.3) * (y > 8))[:, None])
        v = np.minimum(np.abs(ax - np.clip((34 - y) * 0.42, 0, 9.5)), 99); K = mix(K, C['zig'] * 1.2, (sm(2.8, 1.6, v) * (z > 2.5) * sm(36, 32, y) * sm(-14, -8, y))[:, None])                # (the dark arrow on its crown)
        band = np.abs(z - (3.6 - (34 - y) * 0.16)); K = mix(K, C['zig'] * 1.2, (sm(2.3, 1.4, band) * (ax > 7) * sm(40, 36, y) * sm(0, 6, y))[:, None]); K = mix(K, C['zig'], (np.exp(-(((y - 36) / 4) ** 2 + ((z - 4) / 3.2) ** 2)) * (ax > 7))[:, None])   # (a stripe from its eye to the corner of its mouth)
        K = np.where(((((y - 46.6) / 2.3) ** 2 + ((z - 1.2) / 1.8) ** 2 < 1) & (ax > 5))[:, None], C['nose'], K); inn = (((y - 33) / 25) ** 2 + (ax / 8.7) ** 2 < 1) & (z < 0.8); K = np.where(inn[:, None], mix(C['flesh'], C['gum'], (0.5 + 0.5 * np.sin(y * 1.7))[:, None]), K)
        B.put(V, T, K, S1, SCALE)
        for sd in (-1, 1):
            eye(gp(35.6, 3.9, sd * 10.6), (sd * 1, -0.42, 0.12), 2.6, S1, C['venom'], EYES, 1, 0.17)
            for i in range(5): tooth(gp(30 - i * 4.4, -1.6, sd * 4.4), (0, 0.3, -1), 1.9, 0.5, (0, 0.3, 0), S1, 5)
            # (the fangs, folded back along the roof in their sheaths; snakeFang swings them down)
            F = curve([gp(50, -2.4, sd * 4.6), gp(47, -4.4, sd * 4.7), gp(39, -5.2, sd * 4.8), gp(30.5, -3.2, sd * 4.8)], 12); tube(F, lambda i, a: 1.5 * (1.03 - i / 12) ** 0.7, 8, lambda i, a: mix(C['bone0'], C['bone'] * 1.15, min(1, i / 4)), SF, WET)
            tube(F[:7], lambda i, a: (2.3, 2.5, 2.5, 2.4, 2.2, 2.0, 1.5)[i], 9, lambda i, a: mix(C['flesh'], C['gum'], i / 9) * (0.9 + 0.2 * math.cos(i * 2.2)), SF, WET)
        # (the tongue, forked, thin; snakeTongue slides it out through the notch of the lip)
        P = np.array([gp(s0, -3.6) for s0 in np.linspace(26, 50, 6)]); tube(P, lambda i, a: 0.95, 6, lambda i, a: C['nose'], ST, WET, (1, 0.5))
        for sd in (-1, 1): tube(curve([gp(50, -3.6), gp(54, -3.5, sd * 0.9), gp(59, -2.9, sd * 3)], 6), lambda i, a: 0.75 * (1.05 - i / 6), 5, lambda i, a: C['dark'], ST, WET, (1, 0.6))
        f = Form((0, -66, -19), (22, 4, 0), 0.42); s, u, x = -f.y, f.z, f.x
        f.add(l((-6, -4.2, 7.5), (10, -7.0, 11.0), 2.4, 4.2)).add(l((9, -7.2, 11.2), (30, -7.8, 9.6), 4.3, 3.8), 3).add(l((30, -7.8, 9.6), (54, -6.4, 4.4), 3.8, 3.2), 3).add(b((31, -8.4, 0), (25, 3.6, 10.5)), 3).add(b((55.5, -6, 0), (4.2, 3, 5)), 2)
        lab = np.abs(((s + 1.2 * np.clip(u, -9, 0)) / 4.1) % 1 - 0.5) * 2; f.push((0.35 - sm(0.72, 1.0, lab)) * 0.7 * sm(-4.6, -3.2, u - SLIP(s))); d, _ = cells(x * 0.3, s * 0.24 + 4); f.push((np.minimum(d, 0.3) - 0.15) * 2.2 * sm(-7.6, -9, u))
        f.keep(u - (SLIP(s) - 0.35), 0.4).cut(b((32, -4.4, 0), (23, 3.0, 7.6)), 0.7); V, T = f.skin(4200); y, z, ax = -V[:, 1], V[:, 2], np.abs(V[:, 0]); n = noise(ax * 0.2, y * 0.2, z * 0.2 + 7); d, idn = cells(ax * 0.3, y * 0.24 + 4)
        K = mix(C['lip'], C['plate'], idn[:, None]) * (0.65 + 0.5 * n)[:, None]; K = mix(K, C['zig'] * 1.6, ((np.sin(y * 0.75) > 0.55) * sm(-10, -6, z) * 0.8)[:, None]); inn = (((y - 32) / 23.6) ** 2 + (ax / 7.9) ** 2 < 1) & (z > -8.2) & (z > -7.6 - 0 * y); K = np.where(inn[:, None], mix(C['flesh'], C['gum'], (0.5 + 0.5 * np.sin(y * 1.5))[:, None]), K); B.put(V, T, K, SJ1, SCALE)
        for sd in (-1, 1):
            for i in range(9): s0 = 53 - i * 4.4; tooth(gp(s0, -4.6, sd * np.interp(s0, [15, 30, 54], [9.2, 8.2, 3.6])), (0, 0.3, 1), 2.2 - i * 0.06, 0.55, (0, 0.35, 0), SJ1, 5)
        gape(lambda k: gp(8 + k * 8, SLIP(8 + k * 8) + 0.2, 13.4 - k * 0.6), lambda k: gp(8 + k * 8, SLIP(8 + k * 8) - 0.6, 12.8 - k * 0.6), 'snakeHead', 'snakeJaw')

if want('body'): bv, bw = trunk(); claws()
i0 = len(B.V)
if want('lion'): lion()
HEADS = list(range(i0, len(B.V)))
if want('goat'): goat()
i0 = len(B.V)
if want('mane') and want('body'): mane(bv, bw)
HEADS += [i for i in range(i0, len(B.V)) if B.V[i][0][1] < -73]   # (what goes on the stand with the lion's head: the locks from behind its ears forward)
if want('serpent'): serpent()
if want('viper'): serpentHead()
B.done(); print('SCULPT', len(B.P), 'corners', len(B.F), 'triangles')
op, _ = openness(B.P, B.F, 30, 24); K = B.K * (0.28 + 0.72 * np.clip((op - 0.1) / 0.8, 0, 1) ** 1.15)[:, None]
# (the game's light makes painted corners much brighter than they are here: the hide taken down to where it stands dark
# against the lair's rock, the pale parts most, the eyes left as they are)
mt = np.zeros(len(B.P), int); mt[B.F.ravel()] = np.repeat(B.mat, 3); lum = K.mean(1, keepdims=True); dim = np.where(mt >= EYEL, 1.0, np.where(mt == WET, 0.62, np.where(mt == SCALE, 0.36, 0.5)))[:, None]; K = K * dim * (1 - 0.35 * np.clip(lum / 0.25, 0, 1) * (mt < WET)[:, None])

# ---- made a mesh on the bones, with the three new ones (the fangs', the tongue's)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); ai = arm.matrix_world.inverted(); eb = arm.data.edit_bones
def bone(n, par, a, b): e = eb.get(n) or eb.new(n); e.head, e.tail, e.parent = ai @ Vector(a), ai @ Vector(b), eb[par]; e.use_connect = False
one = lambda p: sto(np.array([p]))[0]
bone('snakeJaw', 'snakeHead', one(gp(8, -4.6)), one(gp(20, -5))); bone('snakeFang', 'snakeHead', one(gp(49.6, -2.2)), one(gp(40, -3))); bone('snakeTongue', 'snakeHead', one(gp(26, -3.6)), one(gp(38, -3.6)))
gt = gto(np.array([gp(4.6, -7.2)]))[0]; bone('goatJaw', 'goatHead', gt, gt + GF * 8); bpy.ops.object.mode_set(mode='OBJECT')
m = bpy.data.meshes.new('chimera4'); m.from_pydata(B.P.tolist(), [], B.F.tolist()); o = bpy.data.objects.new('chimera4', m); bpy.context.scene.collection.objects.link(o)
for n, rough in (('hide', 0.9), ('scale', 0.55), ('wet', 0.4), ('eyeLion', 0.3), ('eyeGoat', 0.3), ('eyeSnake', 0.3)):
    mt = bpy.data.materials.new(n); mt.use_nodes = True; bs = next(q for q in mt.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = rough; vc = mt.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; mt.node_tree.links.new(vc.outputs[0], bs.inputs['Base Color']); m.materials.append(mt)
ca = m.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([K, np.ones((len(K), 1))], 1).astype(np.float32).ravel()); m.polygons.foreach_set('material_index', B.mat.astype(np.int32)); m.polygons.foreach_set('use_smooth', np.ones(len(B.F), bool)); m.color_attributes.active_color = ca
vg = {}; base = 0
for V, W in zip(B.V, B.W):
    n = len(V); nm = list(W); A2 = np.stack([W[k] for k in nm], 1) if nm else np.zeros((n, 0)); 
    if A2.shape[1] > 4: th = np.sort(A2, 1)[:, -4][:, None]; A2 = np.where(A2 >= th, A2, 0)
    A2 = A2 / (A2.sum(1, keepdims=True) + 1e-12)
    for j, k in enumerate(nm):
        g = vg.get(k) or vg.setdefault(k, o.vertex_groups.new(name=k))
        for i in np.nonzero(A2[:, j] > 0.01)[0]: g.add([base + int(i)], float(A2[i, j]), 'REPLACE')
    base += n
o.parent = arm; md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm; m.update()
if OUT != '-':
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_yup=True, export_skins=True, export_normals=True, export_vertex_color='MATERIAL'); print('WROTE', OUT, os.path.getsize(OUT) // 1024, 'KB')

# ---- and its head by itself, for the stand by the offering: the lion's, cut behind the mane, the cut closed
if OUT != '-' and want('lion') and want('mane'):
    at = np.cumsum([0] + [len(v) for v in B.V]); keep = np.zeros(len(B.P), bool)
    for i in HEADS: keep[at[i]:at[i + 1]] = True
    ft = keep[B.F].all(1); ix = np.cumsum(keep) - 1; P2 = B.P[keep].copy(); P2[:, 1] = np.minimum(P2[:, 1], -58); n0 = len(P2); a = np.arange(24) / 24 * 2 * math.pi; st = np.concatenate([[(0, -66, 90)], np.stack([np.sin(a) * 15.5, np.full(24, -67.0), 90 + np.cos(a) * 16.5], 1)]); T2 = np.concatenate([ix[B.F[ft]], [(n0, n0 + 1 + (i + 1) % 24, n0 + 1 + i) for i in range(24)]])
    m2 = bpy.data.meshes.new('chimeraHead'); m2.from_pydata(np.concatenate([P2, st]).tolist(), [], T2.tolist()); o2 = bpy.data.objects.new('chimeraHead', m2); bpy.context.scene.collection.objects.link(o2)
    for q in m.materials: m2.materials.append(q)
    c2 = m2.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); K2 = np.concatenate([K[keep], np.tile(C['gum'] * 0.5, (25, 1))]); c2.data.foreach_set('color', np.concatenate([K2, np.ones((len(K2), 1))], 1).astype(np.float32).ravel()); m2.polygons.foreach_set('material_index', np.concatenate([B.mat[ft], np.full(24, WET)]).astype(np.int32)); m2.polygons.foreach_set('use_smooth', np.ones(len(T2), bool)); m2.color_attributes.active_color = c2
    bpy.ops.object.select_all(action='DESELECT'); o2.select_set(True); bpy.context.view_layer.objects.active = o2; hd = os.path.join(os.path.dirname(OUT), 'chimeraHead.glb'); bpy.ops.export_scene.gltf(filepath=hd, export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_normals=True, export_vertex_color='MATERIAL'); print('WROTE', hd, os.path.getsize(hd) // 1024, 'KB'); bpy.data.objects.remove(o2)

# ---- pictures, when asked for
if PIC:
    s = bpy.context.scene; s.render.engine = 'BLENDER_WORKBENCH'; s.render.resolution_x, s.render.resolution_y = 960, 640; sh = s.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = True; s.display.render_aa = '8'; s.view_settings.view_transform = 'Standard'; s.view_settings.exposure = 0.9
    w = bpy.data.worlds.new('w'); s.world = w; w.color = (0.35, 0.36, 0.38); c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; c.clip_end = 4000; c.lens = 60; arm.hide_render = True
    VW = {'side': ((640, -120, 170), (0, 60, 95)), 'front': ((170, -470, 130), (0, -50, 105)), 'lion': ((70, -240, 96), (0, -108, 86)), 'lionS': ((170, -120, 90), (0, -112, 84)), 'goat': ((95, -150, 215), (0, -48, 186)), 'viper': ((70, 410, 50), (0, 290, 13)), 'viperS': ((150, 296, 26), (0, 288, 12)), 'viperT': ((40, 330, 150), (0, 280, 13)), 'coil': ((150, 150, 110), (0, 160, 38)), 'back': ((-330, 380, 210), (0, 60, 80)), 'mouth': ((40, -215, 60), (0, -112, 74))}
    pose = arm.pose.bones
    for k in (A[4].split(',') if len(A) > 4 else VW):
        op2 = k.endswith('!'); q = VW[k.rstrip('!')]; 
        co.location = q[0]; co.rotation_euler = (Vector(q[1]) - Vector(q[0])).to_track_quat('-Z', 'Y').to_euler()
        for n, a in (('snakeJaw', 1.0), ('snakeFang', -1.35)):
            pb = pose[n]; pb.matrix_basis.identity()
            if op2: bpy.context.view_layer.update(); M = arm.matrix_world @ pb.matrix; h = M.to_translation(); R = Matrix.Translation(h) @ Matrix.Rotation(-a if n == 'snakeJaw' else -a, 4, 'X') @ Matrix.Translation(-h); pb.matrix = arm.matrix_world.inverted() @ R @ M
        bpy.context.view_layer.update(); s.render.filepath = f"{PIC}/{k.rstrip('!')}{'O' if op2 else ''}.png"; bpy.ops.render.render(write_still=True)
