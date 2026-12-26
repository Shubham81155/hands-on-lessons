"""The snowy house. Its layout comes from the lesson; brick, tiles, snow, cushions and trees are remade here."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
fresh(6); random.seed(7); D = dumped('house.glb'); by = {}
for o in D.get('fixed', []): by.setdefault(o['m'], []).append(o)
print({k: len(v) for k, v in by.items()})
def grow(o, voxel, smooth=6, faces=None, bump=0, size=1.5, fat=0):
    """Turns hard shapes into one soft skin: snow, cushions, the cat."""
    if fat: apply(o, ('DISPLACE', {'strength': fat, 'mid_level': 0}))
    apply(o, ('REMESH', {'mode': 'VOXEL', 'voxel_size': voxel}), ('SMOOTH', {'factor': .5, 'iterations': smooth}))
    if bump:
        for v in o.data.vertices: v.co += v.normal * bump * noise.fractal(v.co / size, 1, 2, 3)
    if faces and len(o.data.polygons) > faces: apply(o, ('DECIMATE', {'ratio': faces / len(o.data.polygons)}))
    for p in o.data.polygons: p.use_smooth = True
    return o
def loose(o):
    only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT'); return list(bpy.context.selected_objects)
# Snow: the garden is one drift, the ledges get soft caps, the old paper trees go.
snow = loose(join(by.pop('mSnow'), 'snow')); keep = []
for o in snow:
    c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices); w = max(o.dimensions)
    if w > 8: garden = o
    elif any((c.x - x) ** 2 + (-c.y - z) ** 2 < .6 for x, z in ((-5.75, -1.9), (5.95, -1.7), (-5.95, 1.7))) and c.z > .3: bpy.data.objects.remove(o)
    else: keep.append(o)
v, f, n = [], [], 110                                                     # drift, a little higher along the walls and round the trees
def ground(x, z):
    r = math.hypot(x / 6.98, (z - .5) / 5.72); h = .07 + .07 * noise.fractal(Vector((x * .5, z * .5, 3)), 1, 2, 3) + .02 * noise.noise(Vector((x * 3, z * 3, 1)))
    dx, dz = max(abs(x) - 4.55, 0), max(abs(z) - 2.65, 0); h += .22 * math.exp(-math.hypot(dx, dz) * 2.6) * (0 if abs(x + 3.55) < .9 and z > 0 else 1)
    if abs(x + 3.55) < .62 and z > 2.6: h -= .06                          # trodden path
    return h * min(1, max(0, (1.02 - r) * 9)) - .06 * (r > .99)
for j in range(n + 1):
    for i in range(n + 1): x, z = (i / n * 2 - 1) * 7.05, (j / n * 2 - 1) * 5.8 + .5; v.append(at(x, ground(x, z), z))
for j in range(n):
    for i in range(n):
        x, z = ((i + .5) / n * 2 - 1) * 7.05, ((j + .5) / n * 2 - 1) * 5.8 + .5
        if math.hypot(x / 6.98, (z - .5) / 5.72) < 1.03 and not (abs(x) < 4.2 and abs(z) < 2.3): a = j * (n + 1) + i; f.append((a, a + n + 1, a + n + 2, a + 1))
bpy.data.objects.remove(garden); drift = mesh('drift', v, f, 'mSnow')
caps = grow(join(keep, 'caps'), .035, 5, 14000, .035, .3, .025)
# Roof tiles: thick, each a little different
tiles = []
for o in D['tiles']:
    c = sum((q.co for q in o.data.vertices), Vector()) / len(o.data.vertices)
    m = Matrix.Translation(c + Vector((0, 0, random.uniform(-.008, .012)))) @ Matrix.Rotation(random.uniform(-.035, .035), 4, 'Z') @ Matrix.Rotation(random.uniform(-.03, .03), 4, 'X') @ Matrix.Translation(-c); o.data.transform(m)
    lay = o.data.uv_layers.get('UVMap') or o.data.uv_layers.new(name='UVMap'); k = random.random()
    for l in lay.data: l.uv = (k, random.random())
    tiles.append(o)
tiles = join(tiles, 'tiles'); apply(tiles, ('SOLIDIFY', {'thickness': .035, 'offset': -1})); sharp(tiles, 40)
tone = {}                                                                 # one shade per tile, kept in UVMap.u
ridge = by.pop('mRoof')
# Cushions, bedding and the cat become soft
for k, vox, sm, n, bp in (('sofa', .03, 7, 7000, .012), ('cream', .02, 2, 4000, 0), ('quilt', .03, 6, 3500, .03), ('sheet', .025, 6, 4000, .015), ('cat', .016, 5, 4500, .006)):
    if k in by: o = join(by[k], k); by[k] = [grow(o, vox, sm, n, bp, .25)]
for k in ('mWood', 'mFrame', 'mStone', 'mDoor', 'mPost', 'iron', 'steel', 'brass', 'mNew'):
    for o in by.get(k, []):
        if len(o.data.polygons) < 900: apply(o, ('BEVEL', {'width': .012, 'segments': 2, 'limit_method': 'ANGLE'}))
        sharp(o, 35)
STATIC = ['mBrick', 'mChim', 'mStone', 'mFloor', 'mLounge', 'mBed', 'mPlaster', 'mWood', 'mDark', 'mFrame', 'mGlow', 'mNight', 'mPost', 'mDoor', 'brass', 'iron', 'steel', 'lantern', 'shade', 'sofa', 'cream', 'teal', 'cat', 'pale', 'sheet', 'quilt']
print('MISSING', [k for k in STATIC if k not in by])
PICTURE = ('mGlow', 'mNight', 'mLounge', 'mBed')                          # these keep the lesson's own mapping
rest = [o for k in STATIC for o in by.get(k, []) if k not in PICTURE]; pics = [o for k in PICTURE for o in by.get(k, [])]
body = join(rest + ridge, 'body'); box_uv(body, 1.0); body = join([body] + pics, 'body')
for q in list(bpy.data.objects):                                          # leave only what should cast contact shade
    if q.type == 'MESH' and q not in (body, tiles, caps, drift): bpy.data.objects.remove(q)
bake_ao(body, 'house-ao.jpg', 1536, 1.1, 40, .002); box_uv(caps, 2); box_uv(drift, 2)
export('house.glb', [body, tiles, caps, drift])
