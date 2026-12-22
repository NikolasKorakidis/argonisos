# The three great heads at the Chimera's lair (the user, 22 Dec: "3 big shrines of a snake, one of a lion, one of a goat… only
# their head… like statues"): taken from the beast's own model (chimera3.glb, tools/assets/chimera.py), posed, made one solid
# piece, cut down to big facets, worn, chipped and cracked as old stone is, each on a neck that comes up out of a plinth of
# great blocks; how open each corner is to the sky baked into its colour. Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/lair-heads.py -- assets/models/pack/chimera3.glb assets/models/pack [preview folder]
# Writes shrineLion.glb, shrineGoat.glb, shrineSerpent.glb (and altarBeast.glb, the whole beast in stone for the altar, 3.4 m tall): metres, standing on the ground at the origin, looking along +z
# (in the game), about 10 m tall. src/world/lair.js stands them round the ring.
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, noise, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stonework import box, only, mod, cap, block, paint, save

args = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, VIEW = args[0], args[1], (args[2] if len(args) > 2 else None)
random.seed(11)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    for o in list(bpy.data.objects):
        if 'cosphere' in o.name.lower(): bpy.data.objects.remove(o)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); me = next(o for o in bpy.data.objects if o.type == 'MESH')
    if arm.animation_data:
        arm.animation_data.action = None
        for t in arm.animation_data.nla_tracks: t.mute = True
    for b in arm.pose.bones: b.matrix_basis.identity()
    bpy.context.view_layer.update()
    return arm, me

# turn a bone (and what hangs from it) about a world axis through its head
def turn(arm, name, axis, deg):
    b = arm.pose.bones[name]; M = arm.matrix_world @ b.matrix; p = M.translation.copy()
    R = Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-p)
    b.matrix = arm.matrix_world.inverted() @ R @ M; bpy.context.view_layer.update()

# the posed skin as a mesh of its own, only what the named bones hold
def part(arm, me, bones, least=0.5):
    dg = bpy.context.evaluated_depsgraph_get(); ev = me.evaluated_get(dg); m = bpy.data.meshes.new_from_object(ev); m.transform(me.matrix_world)
    names = {g.index: g.name for g in me.vertex_groups}; keep = [sum(g.weight for g in v.groups if names.get(g.group) in bones) >= least for v in me.data.vertices]
    bm = bmesh.new(); bm.from_mesh(m); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v, k in zip(list(bm.verts), keep) if not k], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    o = bpy.data.objects.new('head', bpy.data.meshes.new('head')); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o); return o

def stone(o, name, tall, neck, chips, voxel, faces, lean=0.0, courses=3, wide=5.2, worn=1, extra=None):
    cap(o); lo, hi = box(o); k = tall / (hi.z - lo.z); o.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, 0, -lo.z))); o.data.transform(Matrix.Scale(k, 4)); lo, hi = box(o)
    # the neck's foot: where the plinth goes, under the middle of its lowest part
    low = [v.co for v in o.data.vertices if v.co.z < tall * 0.12]; c = sum(low, Vector()) / len(low); o.data.transform(Matrix.Translation((-c.x, -c.y, 0)))
    if extra: extra(o)
    # (the pieces that are gone: whatever lies beyond each plane, its break rough)
    mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(o.data)
    for p, n in chips:
        p, n = Vector(p), Vector(n).normalized(); g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, clear_outer=True); e = [q for q in g['geom_cut'] if isinstance(q, bmesh.types.BMEdge)]; bmesh.ops.holes_fill(bm, edges=e, sides=0)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    # worn: the wind has rounded it a little, unevenly; and cracks run through it, cut in where a noise crosses nought
    for _ in range(worn): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts:
        q = v.co * 0.42; n = noise.noise(q + Vector((3, 7, 1))); n2 = noise.noise(v.co * 1.7); crack = max(0, 1 - abs(noise.noise(v.co * 0.33 + Vector((9, 2, 5))) + 0.25 * noise.noise(v.co * 1.3)) / 0.03)
        v.co += v.normal * (n * 0.16 + n2 * 0.06 - crack * 0.16)
    bm.to_mesh(o.data); bm.free()
    mod(o, 'DECIMATE', ratio=min(1, faces / len(o.data.polygons)))
    # the plinth: courses of great blocks round a core, the neck let into it; some slipped, one gone
    bm = bmesh.new(); bm.from_mesh(o.data); up = 0
    for i in range(courses):
        h = 1.15 - i * 0.12; w = wide - i * 0.95; n = 4 - (i > 1)
        for s, ax in ((-1, 0), (1, 0), (-1, 1), (1, 1)):
            for j in range(n):
                if random.random() < 0.05 * i: continue
                L = 2 * w / n; a = -w + L * (j + 0.5); q = Vector((a, s * (w - 0.7), up + h / 2)) if ax == 0 else Vector((s * (w - 0.7), a, up + h / 2)); y = random.uniform(-0.04, 0.04) * (1 + i)
                b = block(L - 0.06, 1.45, h - 0.05, q, y + (0 if ax == 0 else math.pi / 2)); m = bpy.data.meshes.new('b'); b.to_mesh(m); b.free(); bm.from_mesh(m)
        b = block(2 * w - 2, 2 * w - 2, h, Vector((0, 0, up + h / 2 - 0.05))); m = bpy.data.meshes.new('b'); b.to_mesh(m); b.free(); bm.from_mesh(m); up += h
    # the head lifted onto it (its verts came first), sunk in a little and leaning as old things do
    n0 = len(o.data.vertices); bm.verts.ensure_lookup_table(); T = Matrix.Translation((0, 0, up - neck)) @ Matrix.Rotation(lean, 4, 'Y'); bmesh.ops.transform(bm, matrix=T, verts=bm.verts[:n0])
    # broken pieces of it round its foot
    for i in range(9):
        if not courses: break
        a = random.uniform(0, 6.28); r = wide * random.uniform(1.0, 1.35); s = random.uniform(0.35, 1.0); b = block(s * 1.3, s, s * 0.8, Vector((math.cos(a) * r, math.sin(a) * r, s * 0.25)), a, 0.12); m = bpy.data.meshes.new('b'); b.to_mesh(m); b.free(); bm.from_mesh(m)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); bm.to_mesh(o.data); bm.free(); paint(o); save(o, name, OUT, VIEW)

X, Y, Z = 'X', 'Y', 'Z'
arm, me = fresh(); B = [b.name for b in arm.data.bones]; sn = lambda *k: {n for n in B if any(n.lower().startswith(q) for q in k)}
for n in ('goatHead', 'snakeHead', 'head', 'neck', 'tail4', 'tail11', 'mouth1', 'goat1'): print('##', n, [round(x, 2) for x in (arm.matrix_world @ arm.pose.bones[n].matrix).translation])
print('## whole', box(part(arm, me, set(B), 0)))
# (the lion's neck stood upright, as a bust's is, its face turned back level, so the mane hangs round it and down into the plinth)
turn(arm, 'mouth1', X, 20); turn(arm, 'head', X, 52)
o = part(arm, me, {'neck', 'head', 'eyeL', 'eyeR', 'spine4', 'spine3'} | sn('mouth', 'tongue', 'cheeck', 'eye', 'tusk'), 0.5); o.data.transform(Matrix.Rotation(math.radians(-58), 4, 'X'))
stone(o, 'shrineLion', 11.2, 3.5, [((0, 0, 2.2), (0, 0, -1))], 0.12, 6200, lean=0.03, courses=2, worn=5)
arm, me = fresh(); turn(arm, 'goatJaw', X, 8)
stone(part(arm, me, sn('goat'), 0.5), 'shrineGoat', 11.2, 0.9, [], 0.11, 5000, lean=-0.035, courses=2, worn=2)
# (the serpent reared up out of its own coils, its head level over you: the tail goes off along +y, so up is a turn about x)
arm, me = fresh(); L = ['tail4', 'tail5', 'tail6', 'tail7', 'tail8', 'tail9', 'tail10', 'tail11', 'snakeHead']
for n, a in zip(L, (72, 34, 16, 0, -14, -28, -34, -30, -26)): turn(arm, n, X, a)
arm.pose.bones['snakeHead'].scale = (1.75, 1.75, 1.75); bpy.context.view_layer.update(); turn(arm, 'snakeJaw', X, -20)
o = part(arm, me, set(L) | {'snakeJaw'}, 0.5); o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
def coils(o):
    bm = bmesh.new(); bm.from_mesh(o.data); N, M, rings = 130, 12, []
    for i in range(N + 1):
        t = i / N; a = 1.6 + t * 6.2832 * 1.9; R = 2.75 - 1.0 * t; z = 0.75 + 1.75 * t; w = 0.35 + 0.72 * min(1, t * 4) ; c = Vector((math.cos(a) * R, math.sin(a) * R, z)); n = Vector((math.cos(a), math.sin(a), 0))
        rings.append([bm.verts.new(c + n * math.cos(j / M * 6.2832) * w + Vector((0, 0, 1)) * math.sin(j / M * 6.2832) * w * 0.9) for j in range(M)])
    for i in range(N):
        for j in range(M): bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % M], rings[i][(j + 1) % M]))
    bm.faces.new(rings[0]); bm.faces.new(list(reversed(rings[-1]))); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
stone(o, 'shrineSerpent', 11.4, 0.25, [], 0.11, 6400, lean=0.02, courses=2, worn=2, extra=coils)
# the beast itself, whole, crouched on the altar (structures.js shrine): its serpent curled up over its back
arm, me = fresh()
for n, a in zip(L, (26, 34, 36, 34, 30, 10, -20, -40, -40)): turn(arm, n, X, a)
turn(arm, 'mouth1', X, 18); turn(arm, 'snakeJaw', X, -16); arm.pose.bones['snakeHead'].scale = (1.3, 1.3, 1.3); bpy.context.view_layer.update()
stone(part(arm, me, {b.name for b in arm.data.bones}, 0), 'altarBeast', 3.6, 0.0, [], 0.035, 7000, courses=0, worn=1)
