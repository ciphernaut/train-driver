# Slims a heavy third-party GLB before it becomes a pack: joins the pieces a mesh was cut into,
# thins every mesh to a number of triangles that goes with its size, shrinks the textures and
# writes them as JPEG. Opens the file with scripts disabled.
#
#   uv run --python 3.11 --with bpy==4.2.0 python -I tools/slim-glb.py -- <in.glb> <out.glb> \
#       [--base 1500] [--per-m 2000] [--tex 1024] [--tex-other 512] [--quality 80] [--ratio '<regex>=<ratio>' ...] [--drop '<regex>']
#       [--narrow '<regex>=<factor>' ...]
#
# A mesh keeps at most base + per-m * (its diagonal in metres, as the file stands) triangles.
# --ratio thins the objects whose name (or whose parent's) matches by a flat ratio instead:
# for thousands of bolts, say, which are small one by one but spread over the whole model.
# --tex is the longest side a texture may keep; --tex-other the same for textures that are not
# a material's colour (default: as --tex). Only the first UV set is kept.
# --drop removes matching objects and everything under them.
# --narrow is the one option that changes a shape: it scales the matching objects across the
# model (its shorter horizontal side) about the centreline, for running gear drawn to a wider
# gauge than the body it is under.
import argparse
import math
import re
import sys

import bpy
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('src')
ap.add_argument('out')
ap.add_argument('--base', type=float, default=1500)
ap.add_argument('--per-m', type=float, default=2000)
ap.add_argument('--tex', type=int, default=1024)
ap.add_argument('--tex-other', type=int, default=0)
ap.add_argument('--quality', type=int, default=80)
ap.add_argument('--ratio', action='append', default=[])
ap.add_argument('--drop')
ap.add_argument('--narrow', action='append', default=[])
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
pairs = lambda rs: [(re.compile(r.rsplit('=', 1)[0], re.I), float(r.rsplit('=', 1)[1])) for r in rs]
flat, narrow = pairs(a.ratio), pairs(a.narrow)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.use_scripts_auto_execute = False
bpy.ops.import_scene.gltf(filepath=a.src, merge_vertices=True)


def names(o):
    return [o.name] + ([o.parent.name] if o.parent else [])


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


if a.drop:
    re_drop = re.compile(a.drop, re.I)
    gone = [o for o in bpy.data.objects if re_drop.search(o.name)]
    for o in gone:
        for c in [o, *o.children_recursive]:
            if c.name in bpy.data.objects:
                bpy.data.objects.remove(c)

# A big mesh arrives cut into pieces of 65,536 points: join the pieces (same parent, same
# material, same place) so that thinning does not open the cuts.
groups = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        key = (o.parent, tuple(m.name if m else '' for m in o.data.materials),
               tuple(round(v, 5) for row in o.matrix_local for v in row))
        groups.setdefault(key, []).append(o)
for group in groups.values():
    if len(group) > 1:
        with bpy.context.temp_override(active_object=group[0], selected_editable_objects=group):
            bpy.ops.object.join()

if narrow:
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    span = [(min(p[i] for p in pts), max(p[i] for p in pts)) for i in (0, 1)]      # Blender: Z is up
    ax = 0 if span[0][1] - span[0][0] < span[1][1] - span[1][0] else 1
    mid = sum(span[ax]) / 2
    for o in meshes:
        f = next((f for rx, f in narrow if any(rx.search(s) for s in names(o))), None)
        if f is not None:
            m, inv = o.matrix_world, o.matrix_world.inverted()
            for v in o.data.vertices:
                w = m @ v.co
                w[ax] = mid + (w[ax] - mid) * f
                v.co = inv @ w
            print(f'narrowed by {f}: {o.name}')

before = after = 0
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    me = o.data
    while len(me.uv_layers) > 1:
        me.uv_layers.remove(me.uv_layers[-1])
    n = tris(me)
    before += n
    corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector(min(c[i] for c in corners) for i in range(3))
    hi = Vector(max(c[i] for c in corners) for i in range(3))
    ratio = next((r for rx, r in flat if any(rx.search(s) for s in names(o))), None)
    if ratio is None:
        ratio = min(1, (a.base + a.per_m * (hi - lo).length) / max(n, 1))
    if ratio < 0.98:
        mod = o.modifiers.new('thin', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
        thin = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = thin
        bpy.data.meshes.remove(me)
        me = thin
        # The normals that came with the file do not survive thinning: smooth, with an edge
        # kept sharp where the faces meet at more than 40 degrees.
        if 'custom_normal' in me.attributes:
            me.attributes.remove(me.attributes['custom_normal'])
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(40))
    after += tris(me)
    print(f'{n:8d} -> {tris(me):7d}  {(hi - lo).length:6.2f} m  {o.name}')

# Colour is kept sharper than the maps the eye reads less closely (normal, roughness, metal).
colour = set()


def feeds(socket, seen=()):
    for link in socket.links:
        node = link.from_node
        if node.type == 'TEX_IMAGE' and node.image:
            colour.add(node.image)
        elif node not in seen:
            for inp in node.inputs:
                feeds(inp, (*seen, node))


for mat in bpy.data.materials:
    for node in (mat.node_tree.nodes if mat.node_tree else []):
        if node.type == 'BSDF_PRINCIPLED':
            feeds(node.inputs['Base Color'])
for im in bpy.data.images:
    w, h = im.size
    most = a.tex if im in colour else a.tex_other or a.tex
    if max(w, h) > most:
        k = most / max(w, h)
        im.scale(max(1, round(w * k)), max(1, round(h * k)))

bpy.ops.export_scene.gltf(filepath=a.out, export_format='GLB', export_image_format='JPEG',
                          export_image_quality=a.quality, export_animations=False, export_yup=True)
print(f'triangles {before} -> {after}; images {len(bpy.data.images)}, {len(colour)} of them colour')
