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
# ---- the hide subdivided once (the user, 21 Dec: "huge chunks of polygons… a little bit more detailed"): each of its
# faces four, the new corners eased out a little, so the outline keeps its shape and rounds off between; their weights
# and the pack's uv (for the colours below) taken from the corners about them
KC = ['body', 'horn', 'tooth', 'face', 'fore', 'claw', 'spine']; code = [KC.index(kind[v]) + 1 for v in bm.verts]   # (kept on the verts themselves, in a layer, 0 for a new corner: adding it, and the operator, make every vert anew)
kl = bm.verts.layers.int.new('kind')
for v, c in zip(bm.verts, code): v[kl] = c
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.verts[0][kl] == 1 and e.verts[1][kl] == 1], cuts=1, use_grid_fill=True)
# (the new corners eased out by hand, not by the operator's smoothing, which throws spikes where the pack's hide has
# seams: each put on the planes its old neighbours' normals make, half way, never further than a fifth of the edge)
bm.normal_update(); old = lambda v: v[kl] > 0
for v in [v for v in bm.verts if not old(v)]:
    nb = [e.other_vert(v) for e in v.link_edges]; ob = [u for u in nb if old(u)] or nb
    q = sum(((v.co - ((v.co - u.co).dot(u.normal)) * u.normal) for u in ob), Vector()) / len(ob); d = (q - v.co) * 0.5; m = 0.2 * sum((u.co - v.co).length for u in ob) / len(ob)
    v.co += d if d.length <= m else d.normalized() * m
for v in bm.verts:
    if not v[kl]: v[kl] = 1
kind = {v: KC[v[kl] - 1] for v in bm.verts}; gone = [v for v in bm.verts if kind[v] in ('horn', 'fore')]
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
def face(vs, col, k, jit=0.4):
    try: f = bm.faces.new(vs)
    except ValueError: return None
    s = swatch(col, k + random.uniform(-jit, jit))
    for l in f.loops: l[uvl].uv = s
    return f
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
# (a face turned so it looks along out: the flat pieces, eyes and pupils, nostrils, which have no inside to find)
def facing(vs, out, col, k):
    n = (vs[1].co - vs[0].co).cross(vs[2].co - vs[0].co)
    return face(vs if n.dot(iv.to_3x3() @ out) >= 0 else vs[::-1], col, k)
def spow(c, e): return math.copysign(abs(c) ** e, c)
# A head's cross-section at s along it (F(s, u, x): the head's own frame, forward, up, across): an arc over the top from
# the left lip to the right, as boxy as p (2 an ellipse, more flatter-topped), ht above u0 and hb below; then, split, the
# roof of the mouth back across from lip to lip (arched up by arch), or, whole, the rest of the round under it. Each
# point with a tag for its colour: the arc's height (-1 to 1), -9 the roof of the mouth, -2 under the chin.
AR = 0.9
def ring(F, s, u0, w, ht, hb, p, split, M=12, B=6, arch=0.45):
    yl = spow(math.sin(AR), 2 / p); lip = u0 - hb * yl; xe = w * spow(math.cos(AR), 2 / p); out = []
    for k in range(M + 1):
        ph = math.pi + AR - k / M * (math.pi + 2 * AR); y = spow(math.sin(ph), 2 / p)
        out.append((F(s, u0 + (y * ht if y >= 0 else y * hb), w * spow(math.cos(ph), 2 / p)), y))
    for k in range(1, B):
        if split: x = xe - 2 * xe * k / B; out.append((F(s, lip + arch * (1 - (x / xe) ** 2), x), -9))
        else: ph = -AR - k / B * (math.pi - 2 * AR); out.append((F(s, u0 + spow(math.sin(ph), 2 / p) * hb, w * spow(math.cos(ph), 2 / p)), -2))
    return out
# A lower jaw's cross-section: round under from lip to lip, dj deep, its top lip at lipJ; then its floor back across, a
# third of the way down (tagged -9)
def jring(F, s, lipJ, wj, dj, p=2.3, M=10, B=5, fd=0.33):
    b = 0.25; ye = spow(math.sin(b), 2 / p); xe = wj * spow(math.cos(b), 2 / p); out = []
    for k in range(M + 1):
        ph = math.pi - b + k / M * (math.pi + 2 * b); y = spow(math.sin(ph), 2 / p)
        out.append((F(s, lipJ - (ye - y) / (ye + 1) * dj, wj * spow(math.cos(ph), 2 / p)), y))
    for k in range(1, B): x = xe - 2 * xe * k / B; out.append((F(s, lipJ - fd * dj * (1 - 0.5 * (x / xe) ** 2), x), -9))
    return out
# Rings of points lofted into a closed skin (each ring its weights; the ends fanned to a point, or to the ring's middle),
# its faces turned outwards from its own middle. col(r, j, tag): the colour of the faces between ring r and the next, from
# point j to the next
def loft(rings, W, col, tip=None, tipW=None):
    V = [[vert(p, W[r]) for p, _ in R] for r, R in enumerate(rings)]; n = len(V[0]); F = []
    for r in range(len(V) - 1):
        for j in range(n):
            i2 = (j + 1) % n; t = (rings[r][j][1] + rings[r][i2][1] + rings[r + 1][j][1] + rings[r + 1][i2][1]) / 4; c, k = col(r, j, t)
            F += [face([V[r][j], V[r][i2], V[r + 1][i2]], c, k), face([V[r][j], V[r + 1][i2], V[r + 1][j]], c, k + 0.15)]
    m0 = vert(sum((p for p, _ in rings[0]), Vector()) / n, W[0]); m1 = vert(tip, tipW) if tip else vert(sum((p for p, _ in rings[-1]), Vector()) / n, W[-1])
    for j in range(n):
        c, k = col(0, j, rings[0][j][1]); F.append(face([V[0][(j + 1) % n], V[0][j], m0], c, k))
        c, k = col(len(V) - 2, j, rings[-1][j][1]); F.append(face([V[-1][j], V[-1][(j + 1) % n], m1], c, k))
    F = [f for f in F if f]; bmesh.ops.recalc_face_normals(bm, faces=F); return V
# a tube along a curve C(t) (0 to 1), N rings of n corners, radius rad(t, i), its weights W; closed at both ends
def bend(C, rad, N, n, W, col):
    R = []
    for i in range(N + 1):
        t = i / N; c = C(t); d = (C(min(1, t + 0.02)) - C(max(0, t - 0.02))).normalized(); x = d.cross(Vector((0, 0, 1))); x = x.normalized() if x.length > 0.1 else X; y = x.cross(d).normalized(); r = rad(t, i); R.append([c, x * r, y * r, W])
    return tube(R, n, col)
def cat(P):   # (a smooth curve through the points P, 0 to 1)
    m = len(P) - 1
    def C(t):
        i = min(m - 1, int(t * m)); u = t * m - i; a, b = P[i], P[i + 1]; p0, p3 = P[max(0, i - 1)], P[min(m, i + 2)]
        return ((2 * a) + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3) * 0.5
    return C
# a thin ribbon (the tongue): points with half-widths, across side, both faces
def ribbon(P, wd, side, upv, W, col, k):
    L = [vert(p - side * w, W) for p, w in zip(P, wd)]; Rr = [vert(p + side * w, W) for p, w in zip(P, wd)]
    for i in range(len(P) - 1):
        facing([L[i], Rr[i], Rr[i + 1], L[i + 1]], upv, col, k)
    L2 = [vert(p - side * w - upv * 0.25, W) for p, w in zip(P, wd)]; R2 = [vert(p + side * w - upv * 0.25, W) for p, w in zip(P, wd)]
    for i in range(len(P) - 1):
        facing([L2[i], R2[i], R2[i + 1], L2[i + 1]], -upv, col, k - 1)
# an eye: an iris in four (its colour, eye k) on the head's side, and over it a pupil, a slit up it (snake) or across (goat)
def eye(c, fwd, upv, out, sz, W, k, slit):
    o = out.normalized(); vs = [vert(c + o * 0.2 + (fwd * math.cos(a) * 1.35 + upv * math.sin(a)) * sz, W) for a in (i * math.pi / 4 for i in range(8))]; facing(vs, o, 'eye', k)   # (round, in eight)
    pw, ph = ((0.17, 0.95) if slit else (0.95, 0.2)); vs = [vert(c + o * 0.45 + (fwd * a + upv * b) * sz, W) for a, b in ((-pw, -ph), (pw, -ph), (pw, ph), (-pw, ph))]; facing(vs, o, 'eye', 3)
    vs = [vert(c + o * 0.5 + (fwd * a + upv * b) * sz, W) for a, b in ((-0.75, 0.55), (-0.35, 0.55), (-0.35, 0.8), (-0.75, 0.8))]; facing(vs, o, 'eye', 4)   # (a catch of light)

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
for i in range(17):
    t = i / 16; c = bez(t); d = (bez(min(1, t + 0.04)) - bez(max(0, t - 0.04))).normalized(); y = X.cross(d).normalized(); r = 18.5 - 8 * t ** 0.75 + (1.5 if i == 0 else 0); R.append([c, X * r * 0.82, y * r, gw(t)])
tube(R, 14, lambda r, a: ('goat', 2.1 + 0.5 * math.sin(a * 2 + r * 0.5) + 0.25 * r * 0.2), phase=0.39)
fw = (MUZ - NK[3]).normalized(); up = X.cross(fw).normalized() * -1
if up.z < 0: up = -up
hp = lambda s, u=0, x=0: NK[3] + (fw * (s if s < 7 else 7 + (s - 7) * 0.8) + up * u + X * x) * Q   # (past the brow its length drawn in: a goat's face is short, not a hound's)
H1 = {'goatHead': 1}; J1 = {'goatJaw': 1}
# Rows of a head down its length, smoothed between (Catmull-Rom on the numbers, the weights blended, split only where both
# ends are): a row (s, u0, w, ht, low, p, weights, split), low the depth under u0 (whole) or the lip's height (split)
def resample(rows, k):
    out = []
    for i in range(len(rows) - 1):
        for m in range(k):
            u = m / k; a, b = rows[i], rows[i + 1]; p0, p3 = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 2)]
            num = [0.5 * ((2 * a[n]) + (b[n] - p0[n]) * u + (2 * p0[n] - 5 * a[n] + 4 * b[n] - p3[n]) * u * u + (3 * a[n] - p0[n] - 3 * b[n] + p3[n]) * u ** 3) for n in range(len(a)) if isinstance(a[n], (int, float)) and not isinstance(a[n], bool)]
            W = {g: a[-2].get(g, 0) * (1 - u) + b[-2].get(g, 0) * u for g in set(a[-2]) | set(b[-2])} if isinstance(a[-2], dict) else None
            out.append((*num, W, a[-1] and (b[-1] or u == 0)) if W is not None else tuple(num))
    out.append(rows[-1]); return out
def at(rows, s, n):   # (a row's number n at s, straight between rows)
    for a, b in zip(rows, rows[1:]):
        if a[0] <= s <= b[0]: u = (s - a[0]) / (b[0] - a[0]); return a[n] + (b[n] - a[n]) * u
    return rows[-1][n]
def head(F, rows, col, tip, tipW):
    R = [ring(F, s0, u0, w, ht, (u0 - lo) / spow(math.sin(AR), 2 / p) if split else lo, p, split) for s0, u0, w, ht, lo, p, W, split in rows]
    return loft(R, [r[6] for r in rows], col, tip, tipW)
def jaw(F, rows, W, col, tip):
    return loft([jring(F, *r) for r in rows], [W] * len(rows), col, tip, W)
xlip = lambda rows, s: at(rows, s, 2) * spow(math.cos(AR), 2 / at(rows, s, 5))   # (how far out the upper lip is at s)
side = lambda rows, s, y: (at(rows, s, 2) * (1 - abs(y) ** at(rows, s, 5)) ** (1 / at(rows, s, 5)), at(rows, s, 1) + y * at(rows, s, 3))   # (a point on the head's side y up it: across, up)

# ---- its head (the user, 21 Dec: "a little bit more love in Chimera"): an ibex's skull from the back of the head to the
# muzzle, a high forehead, the bridge of the nose falling to a square muzzle; the roof of its mouth under it and a lower
# jaw of its own, its floor and the roof pink, a row of incisors at the front of the jaw (a goat has none above)
GS = [(-7, 1.0, 5.4, 6.4, 6.4, 2.0, {'goat3': 0.6, 'goatHead': 0.4}, False), (-2, 2.4, 7.2, 8.0, 7.6, 2.1, H1, False), (3, 3.2, 7.8, 8.2, 7.4, 2.2, H1, False),
      (7, 3.4, 7.9, 7.8, -3.2, 2.3, H1, True), (11, 3.2, 8.0, 7.0, -3.3, 2.3, H1, True), (15, 2.4, 6.9, 6.0, -3.4, 2.4, H1, True), (19, 1.5, 5.8, 5.3, -3.5, 2.4, H1, True),
      (23, 0.7, 5.1, 4.8, -3.6, 2.4, H1, True), (27, 0.0, 4.8, 4.4, -3.7, 2.4, H1, True), (30.5, -0.3, 4.8, 4.2, -3.8, 2.4, H1, True), (33.5, -0.6, 4.5, 3.8, -3.9, 2.3, H1, True), (35.5, -1.0, 3.7, 3.1, -4.0, 2.2, H1, True)]
GR = resample(GS, 3)
def gcol(r, j, t):
    s0 = (GR[r][0] + GR[min(r + 1, len(GR) - 1)][0]) / 2
    if j >= 12: return ('flesh', 2.4 + (r % 3 == 0) * 0.9) if t < -5 else ('goat', 3.0)
    if j in (0, 11): return ('goat', 4.5 if s0 > 20 else 3.6)                   # (the lips, pale)
    d = abs(j + 0.5 - 6)
    if d < 1.6 and s0 > 13: return ('goat', 0.7)                                  # (the dark stripe down its nose)
    if d < 2.6 and s0 < 13: return ('goat', 1.4)                                  # (its forehead)
    if j in (1, 10) and s0 > 16: return ('goat', 3.9)                             # (the cheeks paler)
    return ('goat', (4.1 if s0 > 29 else 2.7) + 0.5 * random.random())
head(hp, GR, gcol, hp(36.6, -1.9), H1)
before = set(bm.verts)   # (what is made from here on is the jaw's: told by what it is, not by place, as bmesh fills the slots the horns left)
GJ = [(s0, at(GS, s0, 4) - 0.15, 0.93 * xlip(GS, s0) / 0.97, dj) for s0, dj in ((6, 5.0), (10, 4.9), (15, 4.4), (20, 3.8), (25, 3.3), (29.5, 2.9), (33, 2.5), (35.5, 2.0))]
jaw(hp, resample(GJ, 2), J1, lambda r, j, t: ('flesh', 2.0 + (r % 2) * 0.6) if j >= 10 else ('goat', 4.4) if j in (0, 9) else ('goat', 3.3 + 0.4 * random.random()), hp(36.6, -5.2))
for i in range(6):   # (its incisors, at the front of the lower jaw, leaning forward)
    x = (i - 2.5) * 0.62; p = hp(34.8 - abs(x) * 0.5, at(GJ, 34.8, 1) - 0.3, x); tuft(p, fw * 0.55 + up, 1.7 * Q, 0.8 * Q, J1, 'bone', 4.6, droop=0, thick=0.5)
ribbon([hp(s0, at(GJ, s0, 1) - 0.33 * at(GJ, s0, 3) + 0.3) for s0 in (12, 17, 22, 26, 28.5)], [w * Q for w in (1.6, 1.9, 1.8, 1.5, 1.1)], X, up, J1, 'flesh', 4)   # (its tongue)
# (the jaw, its teeth and tongue made shut, then let down 0.3 about its hinge: the rig holds the goat's jaw that much
# tighter than its rest even when shut, chimera-rig.js)
hj = hp(5, -3.5); RJ = Matrix.Rotation(0.3, 3, 'X')
for v in [v for v in bm.verts if v not in before]: v.co = iv @ (hj + RJ @ ((inv @ v.co) - hj))
for s in (-1, 1):
    # (the eye under its brow, amber, the pupil a bar across; the ridge of the brow over it; its nostrils; the long ear
    # hanging back; the horn, ringed, sweeping up, back and out)
    x, u = side(GS, 11.5, 0.3); eye(hp(11.5, u, s * x), fw * Q, up * Q, X * s + up * 0.2, 1.25, H1, 0, False)
    x, u = side(GS, 12.5, 0.62); tuft(hp(15.5, u, s * x * 0.94), -fw + X * s * 0.25 + up * 0.1, 8 * Q, 2.8 * Q, H1, 'goat', 1.0, droop=0, thick=0.35)
    c = hp(35.4, -1.7, s * 1.25); facing([vert(c + (up * a + X * s * b) * Q, H1) for a, b in ((-0.7, -0.2), (-0.1, 0.45), (0.6, 0.2), (0.1, -0.35))], fw + X * s * 0.6, 'goat', 0)
    tuft(hp(2, 4.5, s * 6.5), Vector((s, 0.5, -0.32)), 21, 8, H1, 'goat', 2.6, droop=0.12, thick=0.2)
    HN = [hp(3, 9, s * 3.6), hp(-1, 22, s * 6.5), hp(-13, 34, s * 11), hp(-30, 37, s * 17), hp(-45, 29, s * 23), hp(-51, 18, s * 27)]
    def hb(t):
        i = min(4, int(t * 5)); u = t * 5 - i; a, b = HN[i], HN[i + 1]; p0, p3 = HN[max(0, i - 1)], HN[min(5, i + 2)]; return ((2 * a) + (b - p0) * u + (2 * p0 - 5 * a + 4 * b - p3) * u * u + (3 * a - p0 - 3 * b + p3) * u ** 3) * 0.5
    R = []
    for i in range(33):
        t = i / 32; c = hb(t); d = (hb(min(1, t + 0.03)) - hb(max(0, t - 0.03))).normalized(); x = d.cross(Vector((0, 0, 1))); x = x.normalized() if x.length > 0.1 else X; y = x.cross(d).normalized(); r = (6.4 * (1 - t) ** 0.8 + 0.4) * (1.12 if i % 2 and t < 0.85 else 0.95); R.append([c, x * r * 0.8, y * r, H1])
    tube(R, 9, lambda r, a: ('bone', 1.2 + (1.1 if r % 2 else 0) + r * 0.06))
for i in range(7): x = (i - 3) * 0.75; tuft(hp(33 - abs(x) * 1.2 - (i % 2) * 2.5, -6.0, x), Vector((x * 0.12, 0.3, -1)), 14 - abs(x) * 1.6, 7, J1, 'goat', 1.3 + random.random() * 0.6, droop=0.08, thick=0.3)   # (its beard, a dark clump at the chin)
for i in range(13): t = 0.12 + i / 12 * 0.86; c = bez(t); d = (bez(min(1, t + 0.04)) - bez(t - 0.04)).normalized(); b = X.cross(d).normalized(); b = -b if b.y < 0 else b; r = 18.5 - 8 * t ** 0.75; tuft(c + b * r * 0.8, b * 0.9 - d * 0.5, 13 - 4 * t, 6, gw(t), 'goat', 1 + random.random(), droop=0.2)   # (the ridge of hair down the back of its neck)
for i in range(16):   # (a ruff of shaggy hair where it grows out of the lion's hide)
    a = i / 16 * 2 * math.pi; d = Vector((math.sin(a), math.cos(a), 0)); h = surf.ray_cast(Vector((0, -4, 0)) + d * 17 + Vector((0, 0, 200)), Vector((0, 0, -1)), 200); p = h[0] or Vector((0, -4, base)) + d * 17; w = near(p); tuft(p - Vector((0, 0, 1)) - d * 3, d * 0.9 + Vector((0, 0, 0.55)), 17 * random.uniform(0.85, 1.2), 10, w, 'goat' if i % 3 else 'mane', 1.6 + random.random() * 1.2, droop=0.35)

# ---- the serpent at the end of the tail: a viper's broad head, its jaw hung far back
S, o, f = 1.5, Vector((0.2, 258, 13)), Vector((0, 1, 0)); Z = Vector((0, 0, 1)); sp = lambda s, u=0, x=0: o + (f * s + Z * u + X * x) * S
T1, S1, J2 = {'tail11': 1}, {'snakeHead': 1}, {'snakeJaw': 1}
# (its head down its length: rows as the goat's; a viper's, flat-topped and broad at the cheeks, over a mouth that opens
# pink, the long fangs folded back along its roof, small teeth along both jaws, the forked tongue lying in the lower one;
# a zigzag of dark scales down its back, pale lips, yellow eyes slit up the middle, heat pits before them)
SN = [(-12, 1.6, 4.1, 3.9, 3.9, 2.0, {'tail10': 0.5, 'tail11': 0.5}, False), (-6, 1.0, 4.4, 4.1, 4.2, 2.0, T1, False), (0, 0.7, 5.0, 4.4, 4.5, 2.1, {'tail11': 0.6, 'snakeHead': 0.4}, False),
      (5, 1.0, 7.4, 4.8, 4.6, 2.3, S1, False), (9, 1.4, 9.8, 5.0, -0.9, 2.5, S1, True), (14, 1.8, 11.6, 5.2, -0.9, 2.7, S1, True), (19, 2.0, 12.0, 5.4, -0.9, 2.8, S1, True),
      (24, 1.9, 10.4, 5.0, -0.9, 2.8, S1, True), (29, 1.6, 8.4, 4.4, -0.8, 2.7, S1, True), (33, 1.2, 6.6, 3.6, -0.7, 2.5, S1, True), (36.5, 0.8, 4.8, 2.8, -0.6, 2.3, S1, True), (39, 0.4, 3.0, 2.0, -0.5, 2.1, S1, True)]
SR = resample(SN, 3)
def scol(r, j, t):
    s0 = (SR[r][0] + SR[min(r + 1, len(SR) - 1)][0]) / 2
    if j >= 12: return ('flesh', 2.0 + (r % 2) * 0.9) if t < -5 else ('belly', 2.6 + (r % 2) * 0.5)
    if j in (0, 11): return ('belly', 3.8)                                        # (the lips)
    if j in (1, 10): return ('scale', 4.1 + (r % 2) * 0.6)
    d, z = abs(j + 0.5 - 6), abs((s0 / 4.5) % 1 - 0.5) * 2
    if d < 0.9 + 2.6 * z: return ('scale', 0.3 + 0.5 * (r % 2))                  # (the zigzag)
    return ('scale', 2.5 + (r % 2) * 0.8)
head(sp, SR, scol, sp(40.8, 0.0), S1)
SJ = [(s0, at(SN, s0, 4) - 0.1 if s0 >= 9 else -1.0, 0.95 * xlip(SN, max(9, s0)) / 0.97, dj) for s0, dj in ((8, 4.2), (12, 4.6), (18, 4.6), (24, 4.0), (29, 3.4), (33, 2.8), (36.5, 2.2), (39, 1.5))]
jaw(sp, resample(SJ, 2), J2, lambda r, j, t: ('flesh', 1.8 + (r % 2) * 0.7) if j >= 10 else ('belly', 3.8) if j in (0, 9) else ('belly', 2.2 + (r % 2) * 0.5) if 3 <= j <= 6 else ('scale', 3.4 + (r % 2) * 0.5), sp(40.4, -1.8))
floor = lambda s0: at(SJ, s0, 1) - 0.33 * at(SJ, s0, 3)
ribbon([sp(s0, floor(s0) + 0.3) for s0 in (13, 17, 21, 25, 29, 32.5)], [w * S for w in (0.5, 0.75, 0.8, 0.72, 0.6, 0.42)], X, Z, J2, 'flesh', 4.5)   # (its tongue, and the fork)
for s in (-1, 1):
    ribbon([sp(32.5, floor(32.5) + 0.3, 0), sp(35, floor(35) + 0.4, s * 0.55), sp(38, floor(38) + 0.6, s * 1.4)], [w * S for w in (0.28, 0.2, 0.08)], X, Z, J2, 'flesh', 4.5)
    # (the fangs, curved, from the roof of the mouth, folded back along it: hidden in the closed jaw, bared as it opens)
    r0 = sp(33.2, at(SN, 33.2, 4) + 0.6, s * 2.5); bend(cat([r0, r0 + (-f * 0.5 - Z * 1.3) * S, r0 + (-f * 1.6 - Z * 2.4) * S, r0 + (-f * 3.2 - Z * 2.9) * S]), lambda t, i: (0.62 * (1 - t) ** 0.8 + 0.06) * S, 8, 6, S1, lambda r, a: ('bone', 4.8 - r * 0.15))
    for k in range(9):   # (small teeth along both jaws, hooked back)
        s0 = 12 + k * 2.6
        tuft(sp(s0, at(SJ, s0, 1) + 0.2, s * (at(SJ, s0, 2) * 0.97 - 0.9)), Z - f * 0.35, 1.1 * S, 0.55 * S, J2, 'bone', 5, droop=0, thick=0.5)
        if s0 < 31: tuft(sp(s0, at(SN, s0, 4) + 0.3, s * (xlip(SN, s0) - 1.0)), -Z - f * 0.35, 1.0 * S, 0.5 * S, S1, 'bone', 5, droop=0, thick=0.5)
    x, u = side(SN, 24, 0.45); eye(sp(24, u, s * x), f * S, Z * S, X * s + Z * 0.35, 1.5, S1, 2, True)
    for k, s0 in enumerate((21.5, 24, 26.5)): tuft(sp(s0, u + 1.6, s * x * 0.8), Vector((s * 0.6, -1, 0.7)), (3.2 - abs(k - 1) * 0.8) * S, 1.6 * S, S1, 'scale', 1.0, droop=0, thick=0.5)   # (the scales over its eye raised, as a viper's)
    U = [sp(s0, at(SN, s0, 4) + 0.1, s * xlip(SN, s0) * 0.95) for s0 in (9, 11.5, 14)]; L = [sp(s0, at(SJ, s0, 1) - 0.1, s * at(SJ, s0, 2) * 0.95) for s0 in (9, 11.5, 14)]   # (the skin of the gape, from lip to lip at the back of the mouth: it stretches as the jaw opens)
    for out, col, k in ((X * s, 'scale', 3), (-X * s, 'flesh', 1.6)):   # (each side its own corners: one face over the same corners is all bmesh allows)
        Rw = [[vert(p, S1) for p in U], [vert((a + b) / 2, {'snakeHead': 0.5, 'snakeJaw': 0.5}) for a, b in zip(U, L)], [vert(p, J2) for p in L]]
        for A, B in zip(Rw, Rw[1:]):
            for i in range(2): facing([A[i], A[i + 1], B[i + 1], B[i]], out, col, k)
    x, u = side(SN, 34.5, 0.05); c = sp(34.5, u, s * (x + 0.1)); facing([vert(c + (f * a + Z * b) * S, S1) for a, b in ((-0.6, -0.45), (0.6, -0.45), (0.6, 0.45), (-0.6, 0.45))], X * s, 'scale', 0)   # (its heat pit)
    c = sp(40.0, 0.7, s * 1.1); facing([vert(c + (X * s * a + Z * b) * S, S1) for a, b in ((-0.35, -0.3), (0.35, -0.3), (0.35, 0.3), (-0.35, 0.3))], f + X * s * 0.4 + Z * 0.3, 'scale', 0)   # (its nostril)
bm.verts.layers.int.remove(kl); bm.normal_update(); bm.to_mesh(me.data); bm.free()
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
