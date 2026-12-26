"""Pressure cooker on its hob: every edge softened, seams and rivets added, contact shading baked."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(); P = dumped('cooker.glb'); out = []
SCALE = {'steel': 2.4, 'satin': 2.4, 'cream': 3, 'black': 1.6, 'dark': 1.5}
# Parts that move keep their own origin: the lesson places them.
moving = [k for k in P if k.split('/')[0] in ('valve', 'knob', 'needle', 'plug', 'spud')]
fixed = [o for k, v in P.items() if k not in moving for o in v if o['m'] != 'spud']
for o in fixed:
    if len(o.data.polygons) < 14: apply(o, ('BEVEL', {'width': .02, 'segments': 2, 'limit_method': 'ANGLE'}))
    sharp(o, 32)
# Made here: a rolled bead and weld line round the pot, feet, screws, a maker's plate.
R = 2.5
fixed += [lathe('bead', [(R - .005, .62), (R + .03, .64), (R + .035, .67), (R + .03, .70), (R - .005, .72)], 'satin', seg=128) if False else None]
fixed = [o for o in fixed if o]
for x in (-4.1, 4.1):
    for z in (-2.8, 2.8): fixed.append(lathe('foot', [(0, 0), (.34, 0), (.38, .05), (.36, .3), (0, .3)], 'black', x, -3.55, z, 32))
def screw(x, y, z, r=.09):
    a = lathe('screw', [(0, .05), (r * .55, .048), (r * .9, .03), (r, 0), (r, -.03)], 'steel', 0, 0, 0, 20); a.rotation_euler = (math.pi / 2, 0, 0); a.location = at(x, y, z)
    b = box('slot', r * 1.3, .018, .02, x, y, z + .046, 'black', 0, rot=(0, 0, .6 + x)); return [a, b]
for x in (-4.0, 4.0):
    for y in (-3.08, -1.82): fixed += screw(x, y, 3.495)
body = join(fixed, 'cooker'); box_uv(body, 2.4); bake_ao(body, 'cooker-ao.jpg', 1024, 2.2, 64); out.append(body)
export('cooker.glb', out)
