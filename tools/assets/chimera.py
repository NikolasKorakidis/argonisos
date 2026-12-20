# The Chimera of the stories, "a lion in front, a serpent behind, a goat in the middle" (Iliad 6), made from the pack's
# one-headed beast (pack/chimera.glb): its horns and the spines over its shoulders taken off and a mane put on its neck, a
# goat's neck and head grown out of its back with bones of their own (goat1-3, goatHead, goatJaw), its tail thickened and
# ended in a viper's head (snakeHead, snakeJaw), and its hide coloured for each of the three. One mesh, one material, the
# pack's rig and clips kept as they were. Writes a new file beside the pack's (src/creatures/chimera.js loads it):
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/chimera.py -- assets/models/pack/chimera.glb assets/models/pack/chimera3.glb
# Lengths are the model's own units (1 is 5.9 cm in the game); Blender's axes: the beast looks along -y, z is up.
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if 'cosphere' in o.name.lower(): bpy.data.objects.remove(o)   # (the importer's bone shape)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
me = next(o for o in bpy.data.objects if o.type == 'MESH')
if arm.animation_data: arm.animation_data.action = None
for t in (arm.animation_data.nla_tracks if arm.animation_data else []): t.mute = True
for b in arm.pose.bones: b.matrix_basis.identity()
bpy.context.view_layer.update()

# ---- the palette: the pack's own squares to the left, ours to the right, 8 x 8 (column, row from the top)
RAMP = {
    'fur':   ['2a1a0d', '4a2f16', '6b4620', '8a5d2c', 'a5763c', 'bd9152'],
    'mane':  ['120a07', '1f100a', '31180c', '472210', '5e3016', '74401f'],
    'goat':  ['171518', '262327', '3a353a', '524c50', '756d6c', 'a39a92'],
    'scale': ['0f1a10', '182b16', '24411d', '365a26', '50752f', '7b9440'],
    'belly': ['4a4426', '6b6236', '8d8248', 'a89b5c', 'beb273', 'd0c58c'],
    'bone':  ['2c241b', '4a3d2d', '6d5c44', '94805f', 'b8a583', 'd9c9a6'],
    'flesh': ['2a0a0c', '4a1215', '6e1c1d', '8e2c29', 'b04a3e', 'c96a58'],
    'eye':   ['ffb428', 'ff7a1e', 'e6ff3c', '000000', 'ffffff', 'ff3010'],
}
NAMES = list(RAMP)
src_img = next(i for i in bpy.data.images if i.size[0] > 0)
W, H = src_img.size; px = list(src_img.pixels)
img = bpy.data.images.new('chimera3', W * 2, H); q = [0.0] * (W * 2 * H * 4)
lin = lambda h: [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
for y in range(H):
    for x in range(W):
        i, j = (y * W + x) * 4, (y * W * 2 + x) * 4; q[j:j + 4] = px[i:i + 4]
        col, row = min(7, x * 8 // W), min(7, (H - 1 - y) * 8 // H); r = RAMP[NAMES[col]]; c = lin(r[min(row, 5)])
        j = (y * W * 2 + W + x) * 4; q[j:j + 4] = [*c, 1.0]
img.pixels = q; img.pack()
def swatch(name, k):
    c, r = NAMES.index(name), max(0, min(5, int(round(k)))); return Vector((0.5 + (c + 0.5) / 16, 1 - (r + 0.5) / 8))
mat = me.data.materials[0]; tex = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE'); tex.image = img; tex.interpolation = 'Closest'

# ---- the beast's own mesh: welded (the pack's corners are split), its loose parts found, the horns and fore spines off
bm = bmesh.new(); bm.from_mesh(me.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.02)
dl, uvl = bm.verts.layers.deform.verify(), bm.loops.layers.uv.verify()
inv = me.matrix_world; G = {g.name: g.index for g in me.vertex_groups}; GN = {g.index: g.name for g in me.vertex_groups}
def lum(uv):
    x, y = int(min(0.999, max(0, uv.x)) * W), int(min(0.999, max(0, uv.y)) * H); i = (y * W + x) * 4; return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11, px[i] - px[i + 2], px[i] - px[i + 1]
seen, parts = set(), []
for v in bm.verts:
    if v in seen: continue
    st, part = [v], []; seen.add(v)
    while st:
        a = st.pop(); part.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen: seen.add(b); st.append(b)
    parts.append(part)
parts.sort(key=len, reverse=True); kind = {}; gone = []
for k, part in enumerate(parts):
    P = [inv @ v.co for v in part]; c = sum(P, Vector()) / len(P); size = max((p - c).length for p in P)
    w = {}
    for v in part:
        for g, x in v[dl].items(): w[GN[g]] = w.get(GN[g], 0) + x
    main = max(w, key=w.get) if w else ''
    fs = {f for v in part for f in v.link_faces}; L = [lum(l[uvl].uv)[0] for f in fs for l in f.loops]; l = sum(L) / max(1, len(L))
    if k == 0: kd = 'body'
    elif main == 'head' and c.z > 92 and abs(c.x) > 3 and size > 5: kd = 'horn'          # (its two bull's horns)
    elif main in ('head', 'mouth', 'mouth1') or main.startswith(('tongue', 'cheeck', 'eye')): kd = 'tooth' if l > 0.3 else 'face'
    elif c.z > 60 and c.y < 24 and not main.startswith('Leg'): kd = 'fore'               # (the spines over the shoulders and the middle: the mane and the goat stand there)
    elif main.startswith('Leg'): kd = 'claw' if c.z < 10 else 'fore'
    else: kd = 'spine' if abs(c.x) < 11 or c.y > 85 else 'fore'
    if kd in ('horn', 'fore'): gone += part
    for v in part: kind[v] = kd
print('PARTS', len(parts), {k: sum(1 for p in parts if kind[p[0]] == k) for k in set(kind.values())})
EYES = [arm.matrix_world @ arm.pose.bones[n].head for n in ('eyeL', 'eyeR')]
def region(f):   # (which of the three a face of the body belongs to)
    c = inv @ f.calc_center_median(); t = 0
    for v in f.verts:
        for g, x in v[dl].items():
            if GN[g].startswith('tail'): t += x / len(f.verts)
    return c, t
for f in bm.faces:
    kd = kind[f.verts[0]]; uv0 = f.loops[0][uvl].uv.copy(); l, warm, red = lum(uv0); c, t = region(f); n = (inv.to_3x3() @ f.normal).normalized()
    leg = sum(x for v in f.verts for g, x in v[dl].items() if GN[g].startswith('Leg')) / len(f.verts); hd = min((c - e).length for e in EYES)
    if kd == 'tooth': s = swatch('bone', 3 + l * 3 + random.uniform(-0.4, 0.4))
    elif kd == 'claw': s = swatch('bone', 0.8 + l * 3)
    elif kd == 'spine': s = swatch('mane', 1.5 + random.random() * 2) if c.y < 62 else swatch('scale', 0.8 + random.random() * 1.5)
    elif hd < 5.5 and red > 0.16: s = swatch('eye', 0)                                 # (its eyes lit)
    elif red > 0.16 and c.y < -85 and c.z < 86: s = swatch('flesh', 2)                  # (its mouth flesh)
    elif leg > 0.5 and warm < 0.1 and 10 < c.z < 46: s = swatch('mane', 1 + l * 7)      # (the dark bands on its shins)
    elif leg < 0.3 and c.z > 52 and (-84 < c.y < -26) and c.z > 60 + max(0, c.y + 60) * 0.5: s = swatch('mane', 0.8 + l * 4 + random.random())   # (the hide under the mane as dark as it is)
    elif t + random.uniform(-0.35, 0.35) > 0.62: s = swatch('belly', 0.6 + l * 5) if n.z < -0.45 else swatch('scale', 0.8 + l * 7 + random.uniform(-0.5, 0.5))
    else:
        low = max(0, -n.z); s = swatch('fur', 0.9 + l * 7.5 - low * 0.6 + random.uniform(-0.35, 0.35))
    for lp in f.loops: lp[uvl].uv = s
bmesh.ops.delete(bm, geom=gone, context='VERTS')

# ---- the tail a serpent's body: thicker toward its end, where the pack's thins to a point
TB = [arm.matrix_world @ arm.pose.bones[f'tail{i}'].head for i in range(1, 12)]; tip = Vector((0.2, 262, 12)); TB.append(tip)
for v in bm.verts:
    if kind.get(v) not in ('body', 'spine') or not v.is_valid: continue
    p = inv @ v.co
    if p.y < 110: continue
    i = max(0, min(10, next((i for i in range(11) if TB[i + 1].y > p.y), 10))); a, b = TB[i], TB[i + 1]; u = max(0, min(1, (p.y - a.y) / max(1e-3, b.y - a.y))); m = a.lerp(b, u)
    k = 1 + 1.15 * min(1, (p.y - 110) / 140) ** 1.2; p.x = m.x + (p.x - m.x) * k; p.z = m.z + (p.z - m.z) * k; v.co = inv.inverted() @ p
bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()

# ---- what is added, in the world's units: verts (with their weights), faces (with their colour)
body = [v for v in bm.verts if kind.get(v) == 'body']; surf = BVHTree.FromPolygons([inv @ v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces if kind.get(f.verts[0]) == 'body']) if not bm.verts.index_update() else None
kd = KDTree(len(body)); [kd.insert(inv @ v.co, i) for i, v in enumerate(body)]; kd.balance()
def near(p, n=3):   # (the weights of the hide about p: what is planted in it goes with it)
    w = {}
    for co, i, d in kd.find_n(p, n):
        for g, x in body[i][dl].items(): w[GN[g]] = w.get(GN[g], 0) + x / (d + 0.5)
    s = sum(w.values()) or 1; top = sorted(w.items(), key=lambda a: -a[1])[:4]; s = sum(x for _, x in top); return {g: x / s for g, x in top}
newg = ['goat1', 'goat2', 'goat3', 'goatHead', 'goatJaw', 'snakeHead', 'snakeJaw']
for g in newg: G[g] = me.vertex_groups.new(name=g).index
iv = inv.inverted()
def vert(p, w):
    v = bm.verts.new(iv @ p); d = v[dl]
    for g, x in w.items(): d[G[g]] = x
    return v
def face(vs, col, k):
    try: f = bm.faces.new(vs)
    except ValueError: return
    s = swatch(col, k + random.uniform(-0.4, 0.4))
    for l in f.loops: l[uvl].uv = s
# (a tuft: a lock of hair, four-sided and flat, from p along d, long long, wide across and bent down at its end)
def tuft(p, d, long, wide, w, col, k, droop=0.25, thick=0.45):
    d = d.normalized(); s = d.cross(Vector((0, 0, 1))); s = s.normalized() if s.length > 0.05 else Vector((1, 0, 0)); u = s.cross(d).normalized(); m = p + d * long * 0.38; e = p + d * long + Vector((0, 0, -droop * long))
    b = p - d * long * 0.12; R = [vert(m + s * wide * 0.5, w), vert(m + u * wide * thick, w), vert(m - s * wide * 0.5, w), vert(m - u * wide * thick, w)]; B, E = vert(b, w), vert(e, w)
    for i in range(4): face([B, R[(i + 1) % 4], R[i]], col, k - 0.8); face([R[i], R[(i + 1) % 4], E], col, k + (0.5 if i in (0, 1) else -0.4))
# (a tube: rings of n corners, each [centre, its two half-axes, weights], closed at both ends; col(i, a): its colour by ring and angle)
def tube(rings, n, col, cap=(True, True), phase=0.0):
    V = [[vert(c + x * math.cos(a) + y * math.sin(a), w) for a in [phase + i / n * 2 * math.pi for i in range(n)]] for c, x, y, w in rings]
    for r in range(len(V) - 1):
        for i in range(n):
            j = (i + 1) % n; c, k = col(r, phase + (i + 0.5) / n * 2 * math.pi)
            if (r + i) % 2: face([V[r][i], V[r][j], V[r + 1][j]], c, k); face([V[r][i], V[r + 1][j], V[r + 1][i]], c, k + 0.3)
            else: face([V[r][i], V[r][j], V[r + 1][i]], c, k); face([V[r][j], V[r + 1][j], V[r + 1][i]], c, k + 0.3)
    for e, r in ((0, rings[0]), (1, rings[-1])):
        if cap[e]:
            m = vert(r[0], r[3]); L = V[-1] if e else V[0]
            for i in range(n): c, k = col(0 if not e else len(V) - 2, 0); face([L[i], L[(i + 1) % n], m] if e else [L[(i + 1) % n], L[i], m], c, k)
    return V
X = Vector((1, 0, 0))

# ---- the lion's mane: rings of locks round the neck from behind the jaw to the shoulders, each planted in the hide and
# laid back along it; the first stands out round the face, a beard of it under the chin
for r, (y, z, out, long, wide) in enumerate([(-93, 84, 1.9, 19, 12), (-87, 84, 1.5, 25, 14), (-80, 85, 1.15, 29, 16), (-72, 86, 0.95, 33, 18), (-63, 88, 0.8, 36, 19), (-53, 90, 0.68, 36, 19), (-42, 92, 0.55, 33, 18), (-31, 95, 0.45, 27, 16)]):
    n = [16, 18, 18, 19, 20, 20, 18, 15][r]
    for i in range(n):
        a = (i + (r % 2) * 0.5) / n * 2 * math.pi + random.uniform(-0.06, 0.06); d = Vector((math.sin(a), 0, math.cos(a)))
        if r == 0 and abs(math.sin(a)) < 0.3 and math.cos(a) < 0: continue
        if r >= 4 and math.cos(a) < -0.35: continue                      # (not under the chest, between the legs)
        h = surf.ray_cast(Vector((0, y, z)) + d * 60, -d, 60); p = h[0] if h[0] else Vector((0, y, z)) + d * 18
        lay = Vector((d.x * out, 1, d.z * out + 0.12)); top = max(0, math.cos(a)); L = long * random.uniform(0.8, 1.2) * (1 + 0.18 * top)
        tuft(p - d * 1.5, lay, L, wide * random.uniform(0.85, 1.15), near(p), 'mane', [4.2, 3.7, 3.2, 2.7, 2.3, 1.9, 1.7, 1.9][r] + random.uniform(-0.8, 0.8), droop=0.2 + 0.15 * (1 - top), thick=0.34)
for i in range(7): x = (i - 3) * 3.4; h = surf.ray_cast(Vector((x, -100 + abs(i - 3) * 2, 30)), Vector((0, 0, 1)), 80); p = h[0] or Vector((x, -100, 72)); tuft(p, Vector((x * 0.02, 0.45, -1)), 13 * random.uniform(0.8, 1.2), 6, near(p), 'mane', 3 + random.random(), droop=0)
# (its ears, round, standing out of the mane)
for s in (-1, 1): h = surf.ray_cast(Vector((s * 9, -92, 140)), Vector((0, 0, -1)), 80); p = h[0] or Vector((s * 9, -92, 97)); tuft(p - Vector((0, 0, 1)), Vector((s * 0.75, 0.1, 1)), 10, 9, near(p), 'fur', 2.4, droop=0, thick=0.2)
# (and a tuft of the mane's hair down each elbow)
for s in ('L', 'R'):
    e = arm.matrix_world @ arm.pose.bones[f'Leg_{s}_F2'].head
    for i in range(4): p = kd.find(e + Vector((0, 9, 3 - i * 4)))[0]; tuft(p, Vector((0.15 if s == 'L' else -0.15, 1, -0.5)), 13 - i, 6, near(p), 'mane', 2.6 + random.random(), droop=0.15)

# (and its claws: four to a paw, dark and hooked, planted where the paw's front is)
for leg in ('L_F', 'R_F', 'L_B', 'R_B'):
    b = arm.matrix_world @ arm.pose.bones[f'Leg_{leg}5'].head
    for i in range(4):
        x = b.x + (i - 1.5) * 4.6; h = surf.ray_cast(Vector((x, b.y - 40, 3.4)), Vector((0, 1, 0)), 60)
        if h[0]: tuft(h[0] + Vector((0, 1.5, 1.6)), Vector(((i - 1.5) * 0.12, -1, 0.12)), 9.5, 3.4, near(h[0]), 'bone', 1.2, droop=0.42, thick=0.6)

# ---- the goat, out of the middle of its back
base = surf.ray_cast(Vector((0, -8, 200)), Vector((0, 0, -1)), 200)[0].z
NK = [Vector((0, -1, base - 12)), Vector((0, -8, base + 12)), Vector((0, -21, base + 31)), Vector((0, -35, base + 44))]; MUZ = Vector((0, -72, base + 28)); Q = 1.28   # (Q: how much bigger its head is than the numbers below)
def bez(t):   # (down the middle of its neck)
    i = min(2, int(t * 3)); u = t * 3 - i; a, b = NK[i], NK[i + 1]; p0, p3 = NK[max(0, i - 1)], NK[min(3, i + 2)]; return ((2 * a) + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3) * 0.5
gw = lambda t: {'spine2': 1 - t * 8, 'goat1': t * 8} if t < 0.125 else ({'goat1': 1} if t < 0.3 else {'goat1': 1 - (t - 0.3) / 0.12, 'goat2': (t - 0.3) / 0.12} if t < 0.42 else {'goat2': 1} if t < 0.62 else {'goat2': 1 - (t - 0.62) / 0.12, 'goat3': (t - 0.62) / 0.12} if t < 0.74 else {'goat3': 1})
R = []
for i in range(9):
    t = i / 8; c = bez(t); d = (bez(min(1, t + 0.04)) - bez(max(0, t - 0.04))).normalized(); y = X.cross(d).normalized(); r = 18.5 - 8 * t ** 0.75 + (1.5 if i == 0 else 0); R.append([c, X * r * 0.82, y * r, gw(t)])
tube(R, 8, lambda r, a: ('goat', 2.1 + 0.5 * math.sin(a * 2 + r) + 0.25 * r * 0.4), phase=0.39)
fw = (MUZ - NK[3]).normalized(); up = X.cross(fw).normalized() * -1
if up.z < 0: up = -up
hp = lambda s, u=0, x=0: NK[3] + (fw * s + up * u + X * x) * Q
H1 = {'goatHead': 1}; J1 = {'goatJaw': 1}
tube([[hp(-7, 1), X * 5.4 * Q, up * 6.4 * Q, {'goat3': 0.6, 'goatHead': 0.4}], [hp(-1, 2.5), X * 7.4 * Q, up * 8.4 * Q, H1], [hp(8, 3), X * 8 * Q, up * 8 * Q, H1], [hp(16, 2.2), X * 6.6 * Q, up * 6.4 * Q, H1], [hp(23, 0.8), X * 5 * Q, up * 5 * Q, H1], [hp(30, -0.4), X * 4.8 * Q, up * 4.3 * Q, H1], [hp(33.5, -1), X * 3 * Q, up * 2.6 * Q, H1]], 8,
     lambda r, a: ('goat', (4.4 if r >= 3 else 3.2) + 0.5 * math.sin(a)), phase=0.39)
tube([[hp(6, -5.5), X * 5 * Q, up * 3 * Q, J1], [hp(16, -5.6), X * 4.4 * Q, up * 2.6 * Q, J1], [hp(24, -5.2), X * 3.3 * Q, up * 2 * Q, J1], [hp(31.5, -4.8), X * 2.4 * Q, up * 1.4 * Q, J1]], 6, lambda r, a: ('goat', 3.4))
tube([[hp(10, -3), X * 3.6 * Q, up * 1.2 * Q, H1], [hp(30, -3), X * 2.6 * Q, up * 0.8 * Q, H1]], 4, lambda r, a: ('flesh', 1.5))   # (the roof of its mouth)
for s in (-1, 1):
    # (the eye, lit, under its brow; the long ear hanging back; the horn, ringed, sweeping up, back and out)
    e = hp(12, 5.2, s * 6.4); vs = [vert(e + (fw * a + up * b) * 1.5 + X * s * 1.2, H1) for a, b in ((-2.6, 0), (0, 1.7), (2.8, -0.2), (0, -1.5))]; face(vs if s > 0 else vs[::-1], 'eye', 1); vs = [vert(v, H1) for v in ()]
    tuft(hp(2, 4.5, s * 6.5), Vector((s, 0.5, -0.32)), 21, 8, H1, 'goat', 2.6, droop=0.12, thick=0.2)
    HN = [hp(3, 9, s * 3.6), hp(-1, 22, s * 6.5), hp(-13, 34, s * 11), hp(-30, 37, s * 17), hp(-45, 29, s * 23), hp(-51, 18, s * 27)]
    def hb(t):
        i = min(4, int(t * 5)); u = t * 5 - i; a, b = HN[i], HN[i + 1]; p0, p3 = HN[max(0, i - 1)], HN[min(5, i + 2)]; return ((2 * a) + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3) * 0.5
    R = []
    for i in range(17):
        t = i / 16; c = hb(t); d = (hb(min(1, t + 0.03)) - hb(max(0, t - 0.03))).normalized(); x = d.cross(Vector((0, 0, 1))); x = x.normalized() if x.length > 0.1 else X; y = x.cross(d).normalized(); r = (6.4 * (1 - t) ** 0.8 + 0.4) * (1.14 if i % 2 and t < 0.8 else 0.94); R.append([c, x * r * 0.8, y * r, H1])
    tube(R, 6, lambda r, a: ('bone', 1.2 + (1.1 if r % 2 else 0) + r * 0.12))
for i in range(5): tuft(hp(27 - i * 3.4, -6.4, (i % 2 - 0.5) * 2.6), Vector((0, 0.25, -1)), 19 - i * 1.5, 6, J1, 'goat', 4.2 + random.random() * 0.8, droop=0)   # (its beard)
for i in range(13): t = 0.12 + i / 12 * 0.86; c = bez(t); d = (bez(min(1, t + 0.04)) - bez(t - 0.04)).normalized(); b = X.cross(d).normalized(); b = -b if b.y < 0 else b; r = 18.5 - 8 * t ** 0.75; tuft(c + b * r * 0.8, b * 0.9 - d * 0.5, 13 - 4 * t, 6, gw(t), 'goat', 1 + random.random(), droop=0.2)   # (the ridge of hair down the back of its neck)
for i in range(16):   # (a ruff of shaggy hair where it grows out of the lion's hide)
    a = i / 16 * 2 * math.pi; d = Vector((math.sin(a), math.cos(a), 0)); h = surf.ray_cast(Vector((0, -4, 0)) + d * 17 + Vector((0, 0, 200)), Vector((0, 0, -1)), 200); p = h[0] or Vector((0, -4, base)) + d * 17; w = near(p); tuft(p - Vector((0, 0, 1)) - d * 3, d * 0.9 + Vector((0, 0, 0.55)), 17 * random.uniform(0.85, 1.2), 10, w, 'goat' if i % 3 else 'mane', 1.6 + random.random() * 1.2, droop=0.35)

# ---- the serpent at the end of the tail: a viper's broad head, its jaw hung far back, two long fangs
S, o, f = 1.5, Vector((0.2, 258, 13)), Vector((0, 1, 0)); Z = Vector((0, 0, 1)); sp = lambda s, u=0, x=0: o + (f * s + Z * u + X * x) * S
T1, S1, J2 = {'tail11': 1}, {'snakeHead': 1}, {'snakeJaw': 1}
tube([[sp(-12, 1.6), X * 4.1 * S, Z * 3.9 * S, {'tail10': 0.5, 'tail11': 0.5}], [sp(-2, 0.3), X * 4.7 * S, Z * 4.4 * S, {'tail11': 0.7, 'snakeHead': 0.3}], [sp(7, 1), X * 6.6 * S, Z * 5 * S, S1], [sp(14, 1.8), X * 11.5 * S, Z * 5 * S, S1], [sp(20, 2.2), X * 12 * S, Z * 5.6 * S, S1], [sp(27, 2), X * 8.6 * S, Z * 5 * S, S1], [sp(35, 1.2), X * 6 * S, Z * 3.7 * S, S1], [sp(39, 0.6), X * 3.6 * S, Z * 2 * S, S1]], 8, lambda r, a: ('belly', 2.2) if math.sin(a) < -0.5 else ('scale', 3.6 + 0.9 * math.sin(a * 3 + r)), phase=0.39)
tube([[sp(8, -3.4), X * 7 * S, Z * 2.6 * S, J2], [sp(17, -3.8), X * 9.6 * S, Z * 2.2 * S, J2], [sp(28, -3.6), X * 6.6 * S, Z * 1.8 * S, J2], [sp(37, -3), X * 3.6 * S, Z * 1.2 * S, J2]], 6, lambda r, a: ('flesh', 3) if math.sin(a) > 0.4 else ('belly', 3.2))
for s in (-1, 1):
    tuft(sp(34, -0.5, s * 3.6), Vector((s * 0.06, -0.1, -1)), 11 * S, 2.6 * S, S1, 'bone', 5, droop=0, thick=0.5)
    e = sp(25.5, 4.6, s * 8.1); vs = [vert(e + (f * a + Z * b) * S + X * s * 1.1, S1) for a, b in ((-3, 0.4), (0, 1.8), (2.8, -0.6), (0, -1.5))]; face(vs if s < 0 else vs[::-1], 'eye', 2)
    tuft(sp(22, 6, s * 7.6), Vector((s * 0.5, -1, 0.55)), 12 * S, 5 * S, S1, 'scale', 1.4, droop=0, thick=0.4)   # (the horned viper's brow)
    L = [vert(p, J2) for p in (sp(26, -2.2, 0), sp(44, -1.4, s * 1.1), sp(53, -0.4, s * 4.2), sp(45, -1.6, s * -0.2))]; face(L, 'flesh', 4); face([vert(v.co.copy() if False else inv @ v.co, J2) for v in L][::-1], 'flesh', 3)   # (its forked tongue)
bm.normal_update(); bm.to_mesh(me.data); bm.free()
for p in me.data.polygons: p.use_smooth = False
if hasattr(me.data, 'free_normals_split'): me.data.free_normals_split()
at = me.data.attributes.get('custom_normal'); me.data.attributes.remove(at) if at else None
for n in newg: assert n in me.vertex_groups

# ---- the new bones, unposed in the pack's clips
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); ai = arm.matrix_world.inverted(); eb = arm.data.edit_bones
def bone(name, parent, a, b): e = eb.new(name); e.head, e.tail, e.parent = ai @ a, ai @ b, eb[parent]; e.use_connect = False
bone('goat1', 'spine2', NK[0], NK[1]); bone('goat2', 'goat1', NK[1], NK[2]); bone('goat3', 'goat2', NK[2], NK[3]); bone('goatHead', 'goat3', NK[3], MUZ); bone('goatJaw', 'goatHead', hp(5, -3.5), hp(36, -4))
bone('snakeHead', 'tail11', sp(2), sp(38)); bone('snakeJaw', 'snakeHead', sp(9, -2), sp(37, -3)); bpy.ops.object.mode_set(mode='OBJECT')
for t in (arm.animation_data.nla_tracks if arm.animation_data else []): t.mute = False
print('MESH', len(me.data.polygons), 'faces', len(me.data.vertices), 'verts')
for i in bpy.data.images:
    if i != img and i != src_img: continue
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_yup=True, export_skins=True, export_image_format='AUTO', export_optimize_animation_size=True, export_normals=True)
