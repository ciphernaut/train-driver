# Rigs the third-party 0-4-0 saddle tank (packs/train-loco-works-tank: see its manifest for the
# source) so its wheels turn and its rods work. The download is eight meshes, one a material,
# all in one piece; this cuts it into its loose parts, sorts them by where they are into
# wheelsets, coupling rods, connecting rods and crossheads (the rest is the body), quarters the
# right-hand side, thins the meshes and writes a GLB set out as generators/INSTRUCTIONS.md
# "Wheels and rods" asks. Opens the file with scripts disabled.
#
#   uv run --python 3.11 --with bpy==4.2.0 python -I tools/rig-saddle-tank.py -- <in.glb> <out.glb> [debug.svg]
#
# Everything below is in the model's own frame as Blender reads it (metres; x across, y along
# with the front at -y, z up), measured from the model.
import json
import math
import sys

import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, out = args[0], args[1]
debug = args[2] if len(args) > 2 else None

AXLE_Z = 0.765                      # axle centres above the model's floor
AXLES = [-0.904, 0.898]             # front, rear (y)
WHEEL_R = 0.583                     # to the tread
CRANK_R = 0.299                     # pins are built straight below the axles
SMALL = (-1.012, 0.953)             # the crosshead pin (y, z)
DRIVEN = 1                          # the connecting rod drives the rear axle
RAIL_Z = AXLE_Z - WHEEL_R           # the treads' lowest point: rail top
ROD_L = math.hypot(AXLES[DRIVEN] - SMALL[0], AXLE_Z - CRANK_R - SMALL[1])
CYL = ((-2.2, 1.095), SMALL)        # the cylinder's axis, front to crosshead

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    world = o.matrix_world.copy()                 # the file's own nodes turn and place it: bake that in
    o.parent = None; o.data.transform(world); o.matrix_world = Matrix.Identity(4)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.mesh.separate(type='LOOSE')
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)


def seg_dist(p, a, b):
    ax, ay = a; bx, by = b
    t = max(0, min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
    return math.hypot(p[0] - ax - t * (bx - ax), p[1] - ay - t * (by - ay))


def sort(o):
    vs = [v.co for v in o.data.vertices]
    xs = [abs(v.x) for v in vs]; side = 'L' if sum(v.x for v in vs) > 0 else 'R'
    lox, hix = min(xs), max(xs)
    if min(v.x for v in vs) * max(v.x for v in vs) < 0 and lox < 0.5: return 'body'      # spans the middle
    ys = [v.y for v in vs]; zs = [v.z for v in vs]
    pin = (AXLES[DRIVEN], AXLE_Z - CRANK_R)
    if lox >= 0.92 and hix <= 0.99 and min(zs) >= 0.38 and max(zs) <= 0.56 and min(ys) >= -1.05 and max(ys) <= 1.05:
        return 'rod_coupling_' + side
    if lox >= 1.02 and hix <= 1.12 and all(seg_dist((v.y, v.z), SMALL, pin) <= 0.17 for v in vs):
        return 'rod_main_' + side
    if lox >= 0.88 and hix <= 1.2 and min(ys) >= -1.25 and max(ys) <= -0.75 and min(zs) >= 0.78 and max(zs) <= 1.12:
        return 'crosshead_' + side
    if lox >= 0.9 and hix <= 1.15 and max(ys) - min(ys) > 0.3 and max(ys) <= -0.85 and all(seg_dist((v.y, v.z), *CYL) <= 0.06 for v in vs):
        return 'piston_' + side
    for k, ay in enumerate(AXLES):
        if lox >= 0.70 and hix <= 1.005 and all(math.hypot(v.y - ay, v.z - AXLE_Z) <= 0.63 for v in vs):
            return f'wheelset_{k + 1}:{side}'
    return 'body'


groups = {}
for o in bpy.context.scene.objects:
    groups.setdefault(sort(o), []).append(o)
for k in sorted(groups): print('GROUP', k, len(groups[k]), sum(len(o.data.polygons) for o in groups[k]))

if debug:
    S = 260; hue = {'body': '#bbb', 'rod_coupling': '#06c', 'rod_main': '#c00', 'crosshead': '#0a0', 'piston': '#e80', 'wheelset': '#808'}
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{int(8*S)}" height="{int(2.2*S)}" style="background:#fff">']
    for k, objs in groups.items():
        for o in objs:
            if max(v.co.x for v in o.data.vertices) < 0.70 or min(v.co.z for v in o.data.vertices) > 1.9: continue
            for p in o.data.polygons:
                svg.append('<polygon fill="none" stroke="%s" stroke-width="0.4" points="%s"/>' % (hue[k.split(':')[0].rstrip('LR_12').rstrip('_')], ' '.join(f'{(o.data.vertices[i].co.y+3.7)*S:.1f},{(2.1-o.data.vertices[i].co.z)*S:.1f}' for i in p.vertices)))
    svg.append('</svg>'); open(debug, 'w').write('\n'.join(svg))


def move(objs, m):
    for o in objs: o.data.transform(m)


def about_x(y, z, angle):          # a turn about the line across the engine through (y, z)
    return Matrix.Translation((0, y, z)) @ Matrix.Rotation(angle, 4, 'X') @ Matrix.Translation((0, -y, -z))


# Quarter the right-hand side: its pins a quarter turn on from the left's, rods to match.
# Pack space is (x, Y = z, Z = -y); the engine's phase puts a pin at axle + (-R sin p, R cos p)
# in (Y, Z). As built both sides have the pin straight down: phase pi/2. The right goes to 0:
# the pin straight ahead of the axle.
PHASE = {'L': math.pi / 2, 'R': 0.0}
pin_of = lambda k, side: (AXLES[k] - CRANK_R * math.cos(PHASE[side]), AXLE_Z - CRANK_R * math.sin(PHASE[side]))   # (y, z) here
for k in range(2):
    move(groups.get(f'wheelset_{k + 1}:R', []), about_x(AXLES[k], AXLE_Z, -math.pi / 2))   # down goes to the front
py, pz = pin_of(0, 'R')
move(groups.get('rod_coupling_R', []), Matrix.Translation((0, py - AXLES[0], pz - (AXLE_Z - CRANK_R))))
# The right-hand connecting rod: its small end slides level to where the rod reaches the new pin.
py, pz = pin_of(DRIVEN, 'R')
small_y = py - math.sqrt(ROD_L ** 2 - (pz - SMALL[1]) ** 2)
old = math.atan2(SMALL[1] - (AXLE_Z - CRANK_R), AXLES[DRIVEN] - SMALL[0]); new = math.atan2(SMALL[1] - pz, py - small_y)
move(groups.get('rod_main_R', []), Matrix.Translation((0, small_y - SMALL[0], 0)) @ about_x(SMALL[0], SMALL[1], old - new))
move(groups.get('crosshead_R', []) + groups.get('piston_R', []), Matrix.Translation((0, small_y - SMALL[0], 0)))
small = {'L': SMALL[0], 'R': small_y}


def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o


def thin(o, ratio):
    m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = ratio
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)


def origin(o, at, turn=0.0):
    # The mesh stays where it is; the object's own frame goes to `at`, turned about x.
    frame = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'X')
    o.data.transform(frame.inverted()); o.matrix_world = frame


drop = Matrix.Translation((0, 0, -RAIL_Z))
made = {}
for name in ['wheelset_1', 'wheelset_2']:
    made[name] = join(name, groups[name + ':L'] + groups[name + ':R'])
for side in 'LR':
    made['rod_coupling_' + side] = join('rod_coupling_' + side, groups['rod_coupling_' + side])
    made['rod_main_' + side] = join('rod_main_' + side, groups['rod_main_' + side])
    # The piston rod is drawn twice, the copy further into the cylinder, so that it still
    # reaches the gland when the crosshead is at the back of its stroke.
    rods = groups.get('piston_' + side, []); more = []
    ux, uz = CYL[1][0] - CYL[0][0], CYL[1][1] - CYL[0][1]; n = math.hypot(ux, uz)
    for o in rods:
        c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
        c.data.transform(Matrix.Translation((0, -0.45 * ux / n, -0.45 * uz / n))); more.append(c)
    made['crosshead_' + side] = join('crosshead_' + side, groups['crosshead_' + side] + rods + more)
made['body'] = join('body', groups['body'])
for o in made.values(): o.data.transform(drop)
thin(made['body'], 0.3)
for name in ['wheelset_1', 'wheelset_2']: thin(made[name], 0.45)
z = lambda v: v - RAIL_Z
for k, name in enumerate(['wheelset_1', 'wheelset_2']): origin(made[name], (0, AXLES[k], z(AXLE_Z)))
for side in 'LR':
    py, pz = pin_of(DRIVEN, side)
    origin(made['rod_main_' + side], (0, small[side], z(SMALL[1])), math.atan2(pz - SMALL[1], py - small[side]))
    origin(made['crosshead_' + side], (0, small[side], z(SMALL[1])))
    cy, cz = pin_of(0, side)
    origin(made['rod_coupling_' + side], (0, (cy + pin_of(1, side)[0]) / 2, z(cz)))
# Centre it along its length (a vehicle's origin is its middle), and call the window glass by
# the name the engine lights at dark.
ys = [v.co.y for v in made['body'].data.vertices]
MID = (min(ys) + max(ys)) / 2
for o in made.values(): o.matrix_world = Matrix.Translation((0, -MID, 0)) @ o.matrix_world
for m in bpy.data.materials:
    if m.name == 'glass': m.name = 'Glass'

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=False, export_animations=False)
xs = [v.co.x for v in made['body'].data.vertices]; zs = [v.co.z for v in made['body'].data.vertices]
r4 = lambda v: round(v, 4)
print('RIG', json.dumps({
    'triangles': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in made.values()),
    'lengthM': r4(max(ys) - min(ys)), 'widthM': r4(max(xs) - min(xs)), 'heightM': r4(max(zs)),
    'wheelRadiusM': WHEEL_R, 'crankRadiusM': CRANK_R, 'rodLengthM': r4(ROD_L),
    'axlesZM': [r4(MID - a) for a in AXLES], 'axleYM': WHEEL_R, 'drivenAxleZM': r4(MID - AXLES[DRIVEN]),
    'phaseRad': PHASE,
}))
