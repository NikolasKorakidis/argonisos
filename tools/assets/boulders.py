# The island's rocks and boulders, carved anew (the user, 22 Dec: "if we have old 3D elements that we have not touched, rework
# them… rocks and big boulders to fit more in the scenery"). The pack's were smooth eggs set down on the grass. These are
# broken out of bedded rock: blocks split along the same three ways, all dipping with the bed they came from, ledges where
# softer layers have worn back, cracks right through, corners fallen off and lying by, and a foot that spreads into the
# ground, so that each looks like the hill showing through. Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/assets/boulders.py -- assets/models/pack [preview folder]
# Writes cv_boulder0..5.glb and cv_rock0..3.glb (world/flora-pack.js fits them into the carved ones' place).
import bpy, bmesh, sys, os, math, random
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stonework import box, mod, paint, save

args = sys.argv[sys.argv.index('--') + 1:]; OUT, VIEW = args[0], (args[1] if len(args) > 1 else None)
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
rnd = random.uniform
TONE = (0.29, 0.262, 0.225)   # (limestone gone grey-brown, as dark as the pack's rocks were: our light pales everything)

# one block: a box split off by planes near the bed's own three ways and a few across its corners
def split(w, d, h, at, bed, corners=7, cut=0.8):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2.4)
    N = [Vector(q) for q in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1))]
    planes = [((n + Vector((rnd(-.16, .16), rnd(-.16, .16), rnd(-.12, .12)))).normalized(), rnd(0.86, 1.02)) for n in N]
    for _ in range(corners): n = Vector((rnd(-1, 1), rnd(-1, 1), rnd(-0.15, 1))).normalized(); planes.append((n, rnd(cut, cut + 0.32) * (abs(n.x) + abs(n.y) + abs(n.z)) ** 0.5))
    for n, k in planes:
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * k, plane_no=n, clear_outer=True); bmesh.ops.holes_fill(bm, edges=[q for q in g['geom_cut'] if isinstance(q, bmesh.types.BMEdge)], sides=0)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(at)) @ bed @ Matrix.Diagonal((w / 2, d / 2, h / 2, 1)), verts=bm.verts); return bm

# name: blocks (w, d, h, x, y, z of the middle, turn), the bed's dip, how thick its layers, triangles, chips lying by, how round it has worn
ROCKS = {
    'cv_boulder0': ([(4.2, 2.6, 1.0, 0, 0, 0.2, 0), (3.3, 2.2, 0.8, 0.3, 0.1, 0.95, 0.1), (1.9, 1.5, 0.6, -0.3, 0.2, 1.55, -0.15), (1.3, 1.2, 1.1, 2.1, -0.6, 0.1, 0.4)], (0.16, 0.1), 0.34, 1300, 5, 1),
    'cv_boulder1': ([(2.6, 2.4, 1.5, 0, 0, 0.4, 0), (2.0, 1.9, 1.2, 0.15, 0.1, 1.6, 0.35), (1.3, 1.2, 0.8, -0.2, 0, 2.5, 0.1), (1.5, 1.3, 1.1, -1.5, -0.7, 0.2, 0.7)], (0.07, -0.05), 0.5, 1300, 6, 2),
    'cv_boulder2': ([(3.0, 2.2, 2.6, 0, 0, 0.7, 0), (1.8, 1.6, 1.2, 1.7, 0.5, 0.2, 0.3), (1.4, 1.2, 0.9, -1.6, -0.6, 0.1, -0.4)], (0.42, 0.12), 0.42, 1250, 5, 1),
    'cv_boulder3': ([(1.7, 2.5, 2.3, -1.0, 0, 0.7, 0.12), (1.6, 2.2, 1.8, 0.95, 0.15, 0.5, -0.16), (1.1, 1.0, 0.8, 0.1, -1.4, 0.05, 0.5)], (-0.1, 0.14), 0.46, 1300, 7, 1),
    'cv_boulder4': ([(3.2, 2.8, 2.0, 0, 0, 0.55, 0), (2.2, 2.0, 1.0, 0.2, 0.1, 1.55, 0.3), (1.6, 1.6, 0.9, 1.5, -0.9, 0.1, 0.9)], (0.1, 0.2), 0.3, 1300, 4, 4),
    'cv_boulder5': ([(1.9, 1.7, 3.6, 0, 0, 1.2, 0), (1.5, 1.3, 2.2, 1.0, 0.3, 0.6, 0.25), (1.4, 1.5, 1.4, -0.9, -0.5, 0.3, -0.3), (1.0, 0.9, 0.8, 0.5, -1.2, 0.1, 0.6)], (0.14, -0.12), 0.55, 1350, 6, 1),
    'cv_rock0': ([(2.4, 1.8, 1.2, 0, 0, 0.25, 0), (1.3, 1.2, 0.7, 0.3, 0.1, 0.85, 0.3)], (0.2, 0.1), 0.3, 420, 3, 1),
    'cv_rock1': ([(2.8, 1.7, 0.8, 0, 0, 0.15, 0), (1.7, 1.3, 0.5, -0.3, 0, 0.65, 0.1)], (0.12, -0.1), 0.24, 400, 3, 1),
    'cv_rock2': ([(1.7, 1.6, 1.8, 0, 0, 0.4, 0), (1.1, 1.0, 0.9, 1.0, 0.2, 0.1, 0.5)], (0.35, 0.1), 0.36, 420, 3, 1),
    'cv_rock3': ([(2.2, 2.0, 1.4, 0, 0, 0.3, 0)], (0.1, 0.15), 0.3, 380, 3, 4),
}
for i, (name, (blocks, dip, layer, tris, chips, worn)) in enumerate(ROCKS.items()):
    if ONLY and name not in ONLY: continue
    random.seed(40 + i * 7); bpy.ops.wm.read_factory_settings(use_empty=True)
    bed = Matrix.Rotation(dip[0], 4, 'Y') @ Matrix.Rotation(dip[1], 4, 'X'); inv = bed.inverted(); all_ = bmesh.new()
    def join(bm): m = bpy.data.meshes.new('b'); bm.to_mesh(m); bm.free(); all_.from_mesh(m)
    for w, d, h, x, y, z, turn in blocks: join(split(w, d, h, (x, y, z), bed @ Matrix.Rotation(turn, 4, 'Z')))
    o = bpy.data.objects.new(name, bpy.data.meshes.new(name)); all_.to_mesh(o.data); all_.free(); bpy.context.scene.collection.objects.link(o)
    mod(o, 'REMESH', mode='VOXEL', voxel_size=0.045 if 'boulder' in name else 0.035, adaptivity=0)
    bm = bmesh.new(); bm.from_mesh(o.data); s = Vector((i * 5.1, 3 - i, i * 2.2))
    for _ in range(worn): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts:
        q = inv @ v.co; side = 1 - abs(v.normal.z) ** 2; t = q.z / layer + 0.5 * noise.noise(Vector((q.x * 0.5, q.y * 0.5, 7)) + s); k = math.floor(t); f = t - k
        soft = noise.noise(Vector((k * 3.7, i * 1.3, 2.0)))   # (this layer worn back, or standing out)
        seam = max(0, 1 - min(f, 1 - f) / 0.1)                 # (and the seam under it)
        joint = max(0, 1 - abs(noise.noise(Vector((q.x * 0.9, q.y * 0.9, q.z * 0.22)) + s)) / 0.035)   # (a crack standing across the beds)
        v.co += v.normal * (side * (soft * 0.13 - seam * 0.05) - joint * 0.085 + noise.noise(v.co * 1.1 + s) * 0.12 + noise.noise(v.co * 3.7 + s) * 0.03)
        # the foot spreads into the ground
        if v.co.z < 0.35: g = min(1, (0.35 - v.co.z) / 0.8); r = Vector((v.co.x, v.co.y, 0)); v.co += r * g * 0.16
    g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, -0.42)), plane_no=Vector((0, 0, -1)), clear_outer=True)
    bm.to_mesh(o.data); bm.free(); mod(o, 'DECIMATE', ratio=min(1, tris / sum(len(p.vertices) - 2 for p in o.data.polygons)), use_collapse_triangulate=True)
    # what has fallen off it, lying round its foot
    bm = bmesh.new(); bm.from_mesh(o.data); lo, hi = box(o)
    for k in range(chips):
        a = rnd(0, 6.283); w = rnd(0.28, 0.62) * (1 if 'boulder' in name else 0.6); b = split(w * 1.4, w, w * 0.8, ((hi.x - lo.x) * 0.5 * rnd(0.92, 1.1) * math.cos(a), (hi.y - lo.y) * 0.5 * rnd(0.92, 1.12) * math.sin(a), w * 0.1), Matrix.Rotation(rnd(0, 6), 4, 'Z') @ Matrix.Rotation(rnd(-0.5, 0.5), 4, 'X'), 3); m = bpy.data.meshes.new('b'); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(m); b.free(); bm.from_mesh(m)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); bm.to_mesh(o.data); bm.free()
    paint(o, 2.2, 2.2)
    # damp and earth up its foot
    att = o.data.color_attributes['Color']
    for p in o.data.polygons:
        for li in p.loop_indices:
            z = o.data.vertices[o.data.loops[li].vertex_index].co.z; k = 0.62 + 0.38 * max(0, min(1, (z + 0.1) / 0.7)); c = att.data[li].color; att.data[li].color = (c[0] * k * TONE[0], c[1] * k * TONE[1], c[2] * k * TONE[2], 1)
    far = o.copy(); far.data = o.data.copy(); bpy.context.scene.collection.objects.link(far); m = far.data; save(o, name, OUT, VIEW)
    # (and the same with few faces, for from afar: flora-pack.js FAR)
    far = bpy.data.objects.new(name + '_far', m); bpy.context.scene.collection.objects.link(far); mod(far, 'DECIMATE', ratio=0.24 if 'boulder' in name else 0.4); save(far, name + '_far', OUT)
