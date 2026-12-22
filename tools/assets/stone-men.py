# The men the Dead Lands turned to stone (the user, 22 Dec: "we're repeating a lot the statues, and they're all looking the
# same"): there were two, standing alike. Here are twelve, each in another of the Greek suits of armour we have, each caught in
# the middle of something: shielding, reeling, kneeling, crawling, falling. The hero's own rig (armour<Name>.glb) put in a pose
# out of the hero's clips (moves.glb, acts.glb), made one solid piece, worn and cracked, and some of them broken. Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/stone-men.py -- assets/models assets/models/pack [preview folder]
# Writes stoneMan0.glb … stoneMan11.glb: metres, life size, their feet at the origin, looking along +z.
import bpy, bmesh, sys, os, math, random, json, struct
from mathutils import Vector, Matrix, Quaternion, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stonework import box, only, mod, cap, block, paint, save

args = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT, VIEW = args[0], args[1], (args[2] if len(args) > 2 else None)
random.seed(5)
# which suit, which clip and how far into it (0 to 1), what is broken off (planes: a point, and the way that goes, by the figure's own height and side), how far it leans
MEN = [
    ('Spartan', 'guard', 0.5, [], 0.02), ('Theban', 'hitLarge', 0.3, [((0, 0, 1.52), (0.25, 0, 1))], -0.05), ('Athenian', 'runBack', 0.3, [], 0.0),
    ('Perseus', 'pray', 0.5, [], 0.0), ('Theseus', 'crouch', 0.4, [((-0.3, 0, 0), (-1, 0, 0.2))], 0.0), ('Hercules', 'throw', 0.42, [], 0.03),
    ('Achilles', 'deathBack', 0.42, [], 0.0), ('Jason', 'getUp', 0.45, [], 0.0), ('Odysseus', 'slash2', 0.35, [], 0.0),
    ('Bellerophon', 'block', 0.5, [((0, 0, 1.5), (0.3, 0.15, 1))], 0.05), ('Spartan', 'sit', 0.6, [], 0.0), ('Theban', 'deathLeft', 0.5, [], 0.0),
]
# A clip read straight from the file (moves.glb and acts.glb hold bones and no skin or tree, which Blender's importer makes loose
# empties of): the suit's own bones turned as the clip turns them, and how each then stands against how it rested, in the world, z up
Y2Z = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def gltf(path): f = open(path, 'rb').read(); k = struct.unpack('<I', f[12:16])[0]; return json.loads(f[20:20 + k]), f[28 + k:]
def posed(suit, path, clip, at):
    J, B = gltf(path); N = gltf(suit)[0]['nodes']; turned = {}
    def acc(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; t, w, d = {5126: ('f', 4, 1), 5122: ('h', 2, 32767)}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', n * w)
        return [[x / d for x in struct.unpack_from('<%d%s' % (n, t), B, o + r * st)] for r in range(a['count'])]
    for c in (A := next(a for a in J['animations'] if a['name'] == clip))['channels']:
        if c['target']['path'] != 'rotation': continue
        q = A['samplers'][c['sampler']]; T = [x[0] for x in acc(q['input'])]; V = acc(q['output']); t = T[-1] * at; turned[J['nodes'][c['target']['node']]['name']] = V[min(range(len(T)), key=lambda i: abs(T[i] - t))]
    up = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def world(i, now):
        n = N[i]; m = Matrix([n['matrix'][k::4] for k in range(4)]) if 'matrix' in n else Matrix.LocRotScale(Vector(n.get('translation', [0, 0, 0])), Quaternion((n.get('rotation', [0, 0, 0, 1])[3], *n.get('rotation', [0, 0, 0, 1])[:3])), Vector(n.get('scale', [1, 1, 1])))
        if now and n.get('name') in turned: r = turned[n['name']]; t, _, k = m.decompose(); m = Matrix.LocRotScale(t, Quaternion((r[3], *r[:3])).normalized(), k)
        return world(up[i], now) @ m if i in up else m
    return {n['name']: Y2Z @ world(i, True) @ world(i, False).inverted() @ Y2Z.inverted() for i, n in enumerate(N) if n.get('name', '').startswith('mixamorig')}
def load(path):
    was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in was]
    bad = [o for o in new if 'cosphere' in o.name.lower()]; new = [o for o in new if o not in bad]
    for o in bad: bpy.data.objects.remove(o)
    return next((o for o in new if o.type == 'ARMATURE'), None), [o for o in new if o.type == 'MESH']

only_ = {int(x) for x in os.environ['ONLY'].split(',')} if 'ONLY' in os.environ else None
for i, (suit, clip, at, chips, lean) in enumerate(MEN):
    if only_ and i not in only_: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    man, body = load(f'{SRC}/pack/hero.glb'); arm, wear = load(f'{SRC}/pack/armour{suit}.glb'); meshes = body + [m for m in wear if m.name.startswith('wear_')]
    acts = 'acts' if clip in ('kick', 'pickUp', 'drink', 'sit', 'sleep', 'getUp', 'pray', 'throw', 'wave', 'victory') else 'moves'
    D = posed(f'{SRC}/pack/hero.glb', f'{SRC}/{acts}.glb', clip, at)
    def pose(a, b, at):
        b.matrix = at(b); bpy.context.view_layer.update()
        for c in b.children: pose(a, c, at)
    # (the man as the clip has him; then his suit on his own bones, as hero.js's dress does)
    for b in [b for b in man.pose.bones if not b.parent]: pose(man, b, lambda b: man.matrix_world.inverted() @ D[b.name] @ man.matrix_world @ b.bone.matrix_local if b.name in D else b.matrix)
    for b in [b for b in arm.pose.bones if not b.parent]: pose(arm, b, lambda b: man.pose.bones[b.name].matrix if b.name in man.pose.bones else b.matrix)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for m in meshes:
        d = bpy.data.meshes.new_from_object(m.evaluated_get(dg)); d.transform(Matrix.Scale(0.01, 4) @ m.matrix_world); bm.from_mesh(d) # (the rig is in centimetres)
    o = bpy.data.objects.new('man', bpy.data.meshes.new('man')); bm.to_mesh(o.data); bm.free(); bpy.context.scene.collection.objects.link(o)
    lo, hi = box(o); print('##', suit, clip, [round(x, 2) for x in hi - lo], flush=True)
    if not 0.4 < max(hi - lo) < 3.5: raise SystemExit(f'{suit}: not the size of a man; the remesh would run away')
    o.data.transform(Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z)))
    # (the suits are shells: thickened, so the remesh finds them solid)
    mod(o, 'SOLIDIFY', thickness=0.045, offset=-1); mod(o, 'REMESH', mode='VOXEL', voxel_size=0.017, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(o.data)
    for p, n in chips:
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector(p), plane_no=Vector(n).normalized(), clear_outer=True); bmesh.ops.holes_fill(bm, edges=[q for q in g['geom_cut'] if isinstance(q, bmesh.types.BMEdge)], sides=0)
    # (what a break has cut loose goes: a hand in the air)
    left = set(bm.verts); parts = []
    while left:
        part = {left.pop()}; edge = list(part)
        while edge:
            for q in edge.pop().link_edges:
                for v in q.verts:
                    if v in left: left.discard(v); part.add(v); edge.append(v)
        parts.append(part)
    big = max(parts, key=len); bmesh.ops.delete(bm, geom=[v for q in parts if q is not big for v in q], context='VERTS'); bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(1): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update(); s = Vector((i * 3.7, 2, i))
    for v in bm.verts:
        crack = max(0, 1 - abs(noise.noise(v.co * 1.7 + s) + 0.25 * noise.noise(v.co * 6 + s)) / 0.03); v.co += v.normal * (noise.noise(v.co * 3 + s) * 0.014 + noise.noise(v.co * 11) * 0.008 - crack * 0.022)
    bm.to_mesh(o.data); bm.free(); mod(o, 'DECIMATE', ratio=min(1, 3800 / len(o.data.polygons)))
    # the rock it stands grown into, and what has come off it lying round
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.transform(bm, matrix=Matrix.Rotation(lean, 4, 'Y'), verts=bm.verts); lo, hi = box(o); r = max(hi.x - lo.x, hi.y - lo.y) * 0.5
    for k in range(7):
        a = k * 2.4; q = r * (0.25 if k < 3 else random.uniform(0.7, 1.15)); w = random.uniform(0.3, 0.5) * (1.15 if k < 3 else 0.4); b = block(w * 1.4, w, w * 0.3, Vector((math.cos(a) * q, math.sin(a) * q, 0.0)), a, 0.05); m = bpy.data.meshes.new('b'); b.to_mesh(m); b.free(); bm.from_mesh(m)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); bm.to_mesh(o.data); bm.free(); paint(o, 1.3, 4.5); save(o, f'stoneMan{i}', OUT, VIEW)
