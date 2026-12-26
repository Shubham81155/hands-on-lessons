"""Four small objects for the topic picker, each about 2 units across and centred: pot, sunflower, letter blocks. The car is car.glb."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(4); random.seed(9)
def middle(o, size=2.0):
    bake_in(o); co = [v.co for v in o.data.vertices]; lo = Vector([min(c[i] for c in co) for i in range(3)]); hi = Vector([max(c[i] for c in co) for i in range(3)]); k = size / max(hi - lo)
    o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-(lo + hi) / 2)); return o
D = dumped('cooker.glb'); obs = [o for k, v in D.items() for o in v if not k.startswith('knob')]
obs = [o for o in obs if max((Vector(o.bound_box[i]).z for i in range(8))) > -.02]                    # the pot alone, without the hob
face = lathe('face', [(0, 0), (.73, 0)], 'face', 0, 0, 0, 48); face.rotation_euler = (math.pi / 2 - .12, 0, .27); face.location = at(-1.42, 4.76, .72); obs.append(face)
obs.append(lathe('pane', [(2.46, .5), (2.46, 2.56)], 'glass', 0, 0, 0, 64))
pot = middle(join(obs, 'thermodynamics'), 2.2)
# Sunflower: seeds at the golden angle, two rings of petals
parts = [lathe('disc', [(0, .10), (.35, .085), (.55, .04), (.6, -.02), (0, -.1)], 'soil', 0, 0, 0, 48)]
for i in range(1, 300):
    a, q = i * math.radians(137.508), .575 * math.sqrt(i / 300); h = .1 - .06 * (q / .575) ** 2; bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=1); s = bpy.context.object
    s.data.materials.append(mat('seed' if q > .3 else 'seed2')); s.scale = (.021, .015, .018); s.rotation_euler = (0, 0, a); s.location = (q * math.cos(a), q * math.sin(a), h + .012); bake_in(s); parts.append(s)
    for p in s.data.polygons: p.use_smooth = True
for ring, (n, L, up) in enumerate(((21, .5, .0), (21, .46, .05))):
    for i in range(n):
        a = (i + ring * .5) / n * math.tau + random.uniform(-.04, .04); l = L * random.uniform(.92, 1.08); v, f = [], []
        for j in range(9):
            t = j / 8; w = .1 * math.sin(math.pi * min(1, .12 + t * .88)) ** .7 * (1 - .15 * t) + (.0 if t < 1 else -.0)
            for q in (-1, -.5, 0, .5, 1): r = .53 + l * t; y = up + .1 * math.sin(t * 2.6) - .13 * t * t + .02 * abs(q) * (1 - t); v.append(Vector((r * math.cos(a) - q * w * math.sin(a), r * math.sin(a) + q * w * math.cos(a), y)))
        for j in range(8):
            for q in range(4): k = j * 5 + q; f.append((k, k + 5, k + 6, k + 1))
        parts.append(mesh('petal', v, f, 'petal'))
flower = join(parts, 'fibonacci'); flower.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); flower = middle(flower, 2.1)
# Wooden letter blocks
def block(ch, x, y, z, turn, c):
    b = box('b', .92, .92, .92, 0, 0, 0, 'oak', .07, 4); cu = bpy.data.curves.new('t', 'FONT'); cu.body = ch; cu.size = .82; cu.extrude = .025; cu.bevel_depth = .006; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    t = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(t); only(t); bpy.ops.object.convert(target='MESH'); t = bpy.context.view_layer.objects.active; t.data.materials.clear(); t.data.materials.append(mat(c))
    t.rotation_euler = (math.pi / 2, 0, 0); t.location = (0, -.47, 0); o = join([b, t], 'block'); o.rotation_euler = (0, 0, turn); o.location = at(x, y, z); return o
blocks = join([block('A', -.52, 0, 0, .12, 'red'), block('I', .5, 0, .05, -.1, 'blue'), block('?', -.02, .925, .02, .2, 'gold')], 'tokenization'); blocks = middle(blocks, 1.9); box_uv(blocks, 1.2)
export('picker.glb', [pot, flower, blocks])
