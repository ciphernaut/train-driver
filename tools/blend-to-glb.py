# Bake a rigged Blender scene's motion over one cycle into plain keyframes and export a GLB.
# usage: python -I convert.py -- <in.blend> <out.glb> <first frame> <frames per cycle> <samples> <seconds per cycle> <scale> <drop regex>
import bpy, sys, re, math
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out, f0, span, n, secs, scale, drop = a[0], a[1], float(a[2]), float(a[3]), int(a[4]), float(a[5]), float(a[6]), re.compile(a[7])
bpy.ops.wm.open_mainfile(filepath=src, use_scripts=False)
sc = bpy.context.scene
keep = [o for o in sc.objects if o.type == 'MESH' and not o.hide_render and not drop.search(o.name)]
for o in keep:
    for m in o.modifiers:
        if m.type == 'SUBSURF': m.levels = 0
        if m.type == 'BEVEL': m.segments = 1
if span <= 0:                                # measure the cycle from the flywheel's turning
    def ry(f):
        for _ in range(3): sc.frame_set(int(f)); bpy.context.view_layer.update()
        return bpy.data.objects['Flywheel'].evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.to_euler().y
    step = (ry(f0 + 1) - ry(f0)) % (2 * math.pi)
    span = 2 * math.pi / step
    print('cycle is', span, 'frames')
def at(i):
    f = f0 + span * i / n
    for _ in range(3):                       # the rigs have dependency cycles: let them settle
        sc.frame_set(int(math.floor(f)), subframe=f - math.floor(f))
        bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    return {o.name: o.evaluated_get(dg).matrix_world.copy() for o in keep}
frames = [at(i) for i in range(n + 1)]
# The geared engine's valve rod is rigged with a dependency cycle that newer Blenders do not
# resolve (the spindle drifts away). Work it out instead: the rod's big end rides the eccentric,
# its small end is a pin sliding level with the valve chest, and the spindle follows the pin.
if 'SteamPiston' in frames[0] and 'Cylinder.005' in frames[0]:
    rod0, pin0 = frames[0]['Cylinder.005'].copy(), frames[0]['SteamPiston'].copy()
    cap0 = pin0.inverted() @ frames[0]['CapHead_Straight.002']
    d0 = pin0.translation - rod0.translation
    L, a0 = math.hypot(d0.x, d0.z), math.atan2(d0.z, d0.x)
    zc = bpy.data.objects['Cube'].matrix_world.translation.z
    turn0 = rod0.to_3x3().to_4x4()
    sx = pin0.to_scale()
    for f in frames:
        e = f['Cylinder.005'].translation.copy()
        pin = Vector((e.x - math.sqrt(L * L - (zc - e.z) ** 2), pin0.translation.y, zc))
        th = -(math.atan2(pin.z - e.z, pin.x - e.x) - a0)
        f['Cylinder.005'] = Matrix.Translation(e) @ Matrix.Rotation(th, 4, 'Y') @ turn0
        f['SteamPiston'] = Matrix.Translation(pin) @ Matrix.Diagonal((*sx, 1))
        f['CapHead_Straight.002'] = f['SteamPiston'] @ cap0
worst = max((frames[n][k].translation - frames[0][k].translation).length for k in frames[0])
print('cycle closes to', worst, '(scene units)', sorted(((frames[n][k].translation - frames[0][k].translation).length, k) for k in frames[0])[-5:])

at(0)
dg = bpy.context.evaluated_depsgraph_get()
COLOURS = { 'Aluminium': ((0.72, 0.73, 0.75), 0.9, 0.38), 'Messing': ((0.80, 0.58, 0.20), 0.9, 0.32), 'DarkMetal': ((0.10, 0.11, 0.12), 0.7, 0.5),
            'gold_brass': ((0.80, 0.58, 0.20), 0.9, 0.32), 'steel': ((0.35, 0.36, 0.38), 0.9, 0.4), 'iron': ((0.30, 0.10, 0.07), 0.5, 0.6), 'tin': ((0.82, 0.82, 0.85), 0.9, 0.35) }
mats = {}
def mat(old):
    name = old.name if old else 'steel'
    if name not in mats:
        m = bpy.data.materials.new('m_' + name); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        col, metal, rough = COLOURS.get(name, (tuple(old.diffuse_color[:3]) if old else (0.4, 0.4, 0.4), 0.0, 0.7))
        b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
        mats[name] = m
    return mats[name]
new = bpy.data.scenes.new('export')
bpy.context.window.scene = new
new.render.fps = max(1, round(n / secs)); new.frame_start = 0; new.frame_end = n
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
made, tris, moving = [], 0, 0
for o in keep:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    slots = [s.material for s in o.material_slots] or [None]
    me.materials.clear()
    for s in slots: me.materials.append(mat(s))
    me.calc_loop_triangles(); tris += len(me.loop_triangles); print('  ', o.name, len(me.loop_triangles))
    ob = bpy.data.objects.new(re.sub(r'[^A-Za-z0-9]+', '_', o.name), me)
    new.collection.objects.link(ob)
    for v in me.vertices:
        p = frames[0][o.name] @ v.co
        for i in range(3): lo[i] = min(lo[i], p[i]); hi[i] = max(hi[i], p[i])
    made.append((o.name, ob))
root = bpy.data.objects.new('root', None); new.collection.objects.link(root)
root.matrix_world = Matrix.Scale(scale, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))
for name, ob in made:
    ob.parent = root; ob.matrix_parent_inverse = Matrix.Identity(4); ob.rotation_mode = 'QUATERNION'
    ms = [f[name] for f in frames]
    still = all((m.translation - ms[0].translation).length < 1e-5 and (m.to_quaternion().rotation_difference(ms[0].to_quaternion())).angle < 1e-4 for m in ms)
    ob.matrix_basis = ms[0]
    if still: continue
    moving += 1
    prev = None
    for i, m in enumerate(ms[:-1] + [ms[0]]):
        loc, q, s = m.decompose()
        if prev and prev.dot(q) < 0: q.negate()
        prev = q.copy()
        ob.location, ob.rotation_quaternion, ob.scale = loc, q, s
        for path in ('location', 'rotation_quaternion'): ob.keyframe_insert(path, frame=i)
    for fc in ob.animation_data.action.fcurves:
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
print('objects', len(made), 'moving', moving, 'triangles', tris, 'size m', tuple(round((hi[i] - lo[i]) * scale, 2) for i in range(3)), 'materials', list(mats))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, use_active_scene=True, export_animations=True, export_animation_mode='SCENE', export_yup=True, export_apply=False)
