# What the scripts that carve stone share (lair-heads.py, stone-men.py): meshes made solid, worn and coloured as old stone is.
# Blender's axes: z up, a figure looking along -y; metres.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise, Euler
from mathutils.bvhtree import BVHTree

def box(o): P = [v.co for v in o.data.vertices]; return Vector((min(p.x for p in P), min(p.y for p in P), min(p.z for p in P))), Vector((max(p.x for p in P), max(p.y for p in P), max(p.z for p in P)))
def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def mod(o, kind, **k):
    only(o); m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    bpy.ops.object.modifier_apply(modifier=m.name)

# close the open cuts (the neck's), so the remesh finds an inside
def cap(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()

# a block of dressed stone, its corners knocked off, its faces never quite flat
def block(w, d, h, at, yaw=0, k=0.05):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        q = v.co.copy(); c = max(0, abs(q.x) + abs(q.y) + abs(q.z) - 1.25); q *= 1 - c * random.uniform(0.05, 0.5); v.co = Vector((q.x * w, q.y * d, q.z * h)) + Vector([random.uniform(-k, k) for _ in range(3)])
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ Matrix.Rotation(yaw, 4, 'Z'), verts=bm.verts); return bm

# A stone thing's colour, kept in its corners: how open each corner is to the sky, the rain's dark streaks down it, lichen on what looks up, rust-red veins (reach: how far off, in metres, a wall still
# shades it; grain: how much finer its streaks and lichen are than on something ten metres tall)
def paint(o, reach=7, grain=1):
    bm = bmesh.new(); bm.from_mesh(o.data); tree = BVHTree.FromBMesh(bm); dirs = []
    for i in range(40): z = 1 - (i + 0.5) / 40 * 1.15; t = i * 2.39996; r = math.sqrt(max(0, 1 - z * z)); dirs.append(Vector((r * math.cos(t), r * math.sin(t), z)))
    att = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); seen = {}
    for p in o.data.polygons:
        for li in p.loop_indices:
            v = o.data.vertices[o.data.loops[li].vertex_index]; key = (v.index, tuple(round(x, 1) for x in p.normal))
            if key not in seen:
                hit = tot = 0
                for d in dirs:
                    w = d.dot(p.normal)
                    if w <= 0.02: continue
                    tot += w; at = tree.ray_cast(v.co + p.normal * reach * 0.008 + d * reach * 0.003, d, reach)[0]; hit += w if at is None else w * min(1, (at - v.co).length / reach) * 0.5
                ao = (hit / tot if tot else 1) ** 1.25; q = v.co * grain; streak = 0.5 + 0.5 * noise.noise(Vector((q.x * 1.6, q.y * 1.6, q.z * 0.16))); t = 0.62 + 0.3 * noise.noise(q * 0.5) + 0.16 * noise.noise(q * 2.1)
                L = max(0.05, ao * (0.55 + 0.45 * streak) * t * 1.25); vein = max(0, 1 - abs(noise.noise(q * 0.27 + Vector((4, 4, 8)))) / 0.05); lich = max(0, p.normal.z - 0.45) * max(0, noise.noise(q * 0.8 + Vector((1, 5, 2)))) * 2.2
                c = [L * 0.97, L, L * 0.93]; c = [c[0] + (L * 1.35 - c[0]) * vein * 0.6, c[1] + (L * 0.8 - c[1]) * vein * 0.6, c[2] + (L * 0.55 - c[2]) * vein * 0.6]; c = [c[0] + (L * 1.25 - c[0]) * lich, c[1] + (L * 1.32 - c[1]) * lich, c[2] + (L * 0.8 - c[2]) * lich]; seen[key] = [min(1, max(0, x)) for x in c] + [1]
            att.data[li].color = seen[key]
    bm.free(); o.data.materials.clear(); mt = bpy.data.materials.new('stone'); o.data.materials.append(mt); mt.use_nodes = True; nt = mt.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; nt.links.new(a.outputs['Color'], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    for p in o.data.polygons: p.use_smooth = False

# written out as a .glb of its own, and pictured from the front and the side if view is a folder; everything else in the scene goes
def save(o, name, out, view=None):
    o.name = name; lo, hi = box(o); print('##', name, len(o.data.polygons), 'faces', [round(x, 1) for x in lo], [round(x, 1) for x in hi])
    for q in list(bpy.data.objects):
        if q is not o: bpy.data.objects.remove(q)
    only(o); bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', use_selection=True, export_vertex_color='ACTIVE' if 'export_vertex_color' in bpy.ops.export_scene.gltf.get_rna_type().properties else None, export_animations=False)
    if view: look(o, name, view)

def look(o, name, view):
    sc = bpy.context.scene; lo, hi = box(o); c = (lo + hi) / 2; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.rotation_euler = Euler((0.8, 0.3, -0.6)); sc.collection.objects.link(sun); sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.25, 0.27, 0.3); sc.world.use_nodes = False
    try: sc.render.engine = 'BLENDER_WORKBENCH'
    except TypeError: pass
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'; sc.display.shading.show_cavity = True; sc.render.resolution_x = 560; sc.render.resolution_y = 640
    for i, a in enumerate((-90, -40)):
        d = (hi - lo).length * 1.25; r = math.radians(a); cam.location = c + Vector((math.cos(r) * d, math.sin(r) * d, 3)); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 48; sc.render.filepath = f'{view}/{name}{i}.png'; bpy.ops.render.render(write_still=True)

