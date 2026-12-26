"""The street round the house at night: snowfield, dark neighbours with lit windows, firs, lamps."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
fresh(3); random.seed(5); own = []
v, f, nx, nz = [], [], 90, 60
for j in range(nz + 1):
    for i in range(nx + 1):
        x, z = -46 + i / nx * 92, -34 + j / nz * 52; r = max(0, 1 - math.hypot(x / 9, (z - .5) / 8)); b = max(0, -z - 6) / 28
        v.append(at(x, -.06 - .25 * min(1, r * 3) * 0 - .1 * (r > 0) + .5 * (1 - min(1, r * 4)) * noise.fractal(Vector((x * .12, z * .16, 0)), 1, 2, 3) * min(1, max(0, math.hypot(x / 9, z / 8) - 1)) + b * 1.2, z))
for j in range(nz):
    for i in range(nx): a = j * (nx + 1) + i; f.append((a, a + nx + 1, a + nx + 2, a + 1))
own.append(mesh('field', v, f, 'snow'))
def house(x, z, w, h, turn, seed):
    random.seed(seed); parts = [box('w', w, h, 5, 0, h / 2, 0, 'wall', 0)]
    A = math.atan2(2.6, 2.9); L = 4.2
    g = mesh('gable', [at(-w / 2, h, 2.5), at(-w / 2, h, -2.5), at(-w / 2, h + 2.4, 0), at(w / 2, h, 2.5), at(w / 2, h, -2.5), at(w / 2, h + 2.4, 0)], [(0, 1, 2), (3, 5, 4)], 'wall', False); parts.append(g)
    for s in (-1, 1): parts.append(box('roof', w + .7, .34, L, 0, h + 1.27, s * 1.5, 'snow', .14, 3, (s * .74, 0, 0)))
    parts += [box('ch', .8, 2, .8, w * .28, h + 2.5, -.4, 'wall', .03), box('cs', .9, .2, .9, w * .28, h + 3.55, -.4, 'snow', .09, 3), box('door', 1, 2, .1, -w * .3, 1, 2.52, 'dark', .02)]
    for i in range(int(w // 2)):
        for y in (1.6, 4.1):
            wx = -w / 2 + 1.1 + i * 2
            if y < 2 and abs(wx + w * .3) < 1: continue
            parts += [box('win', .95, 1.2, .06, wx, y, 2.52, 'lit' if random.random() < .62 else 'dark', 0), box('fr', .05, 1.2, .1, wx, y, 2.54, 'frame', 0), box('fr', .95, .05, .1, wx, y, 2.54, 'frame', 0), box('sill', 1.2, .14, .25, wx, y - .68, 2.6, 'snow', .05)]
    o = join(parts, 'nb'); o.location = at(x, 0, z); o.rotation_euler = (0, 0, turn); return o
own += [house(-24, -17, 9, 5.4, .25, 1), house(-12.5, -19, 8, 5.2, .06, 2), house(13.5, -18.5, 9, 5.5, -.12, 3), house(1.5, -24, 10, 5.4, 0, 6), house(25, -15, 9, 5.2, -.35, 4)]
room = join(own, 'street'); box_uv(room, 3)
lamps = [prop('street_lamp_01', x, -.05, z, 1.55, .2, 5000) for x, z in ((-11.5, -5.5), (10.5, -6.5))]
for o in lamps: b = [o.matrix_basis @ Vector(c) for c in o.bound_box]; print('PROP', o.name, [round(max(p[i] for p in b) - min(p[i] for p in b), 2) for i in range(3)], len(o.data.polygons), [m.name for m in o.data.materials])
export('street.glb', [room] + lamps)
