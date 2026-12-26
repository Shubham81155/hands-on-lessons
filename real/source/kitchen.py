"""The kitchen round the cooker: worktop, tiled wall, shelf, and downloaded props. 1 unit is about 6.4 cm."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(); random.seed(4); TOP, WALL, K = -4.12, -8.6, 15.5; own = []
own.append(box('worktop', 70, 1.1, 18.5, -4, TOP - .55, .6, 'oak', .16, 3))
own.append(box('wall', 70, 22, .5, -4, TOP + 11, WALL - .25, 'tile', 0))
own.append(box('upstand', 70, .9, .35, -4, TOP + .45, WALL + .18, 'oak', .06, 2))
own.append(box('shelf', 21, .42, 3.3, 3.5, 3.35, WALL + 1.75, 'oak', .07, 2))
for x in (-5, 3, 11): own += [box('b1', .22, 1.9, .16, x, 2.25, WALL + .1, 'iron', .03), box('b2', .22, .16, 2.9, x, 3.06, WALL + 1.5, 'iron', .03)]
own.append(lathe('rail', [(.07, -9), (.09, -9), (.09, 9), (.07, 9)], 'iron', 0, 0, 0, 16)); own[-1].rotation_euler = (0, math.pi / 2, 0); own[-1].location = at(3.5, 1.15, WALL + .75)
# Glass jars with dry goods
for i, (x, h, m) in enumerate([(-5.4, 2.1, 'lentil'), (-3.7, 2.5, 'pasta'), (-2.0, 1.9, 'rice'), (6.6, 2.4, 'bean'), (8.3, 2.0, 'lentil'), (10.0, 2.6, 'pasta')]):
    y, z = 3.56, WALL + 1.8; f = h * random.uniform(.55, .85)
    own += [lathe('jar', [(0, .03), (.6, .03), (.68, .1), (.68, h - .35), (.58, h - .1), (.58, h), (.55, h), (.55, h - .12), (.64, h - .38), (.64, .12), (.57, .07), (0, .07)], 'glass', x, y, z, 40),
            lathe('goods', [(0, .09), (.62, .1), (.62, f), (.3, f + .06), (0, f + .03)], m, x, y, z, 32), lathe('lid', [(0, h + .32), (.5, h + .3), (.62, h + .22), (.62, h), (.0, h)], 'oak', x, y, z, 40)]
# A hanging cloth
v, f = [], []
for j in range(26):
    for i in range(22): u, w = i / 21, j / 25; v.append(at(9.2 + u * 2.3, 1.25 - w * 3.6, WALL + .95 + math.sin(u * 13 + w * 1.5) * .13 * (.3 + w) + .05 * math.sin(w * 7)))
for j in range(25):
    for i in range(21): a = j * 22 + i; f.append((a, a + 1, a + 23, a + 22))
own.append(apply(mesh('cloth', v, f, 'cloth'), ('SOLIDIFY', {'thickness': .06})))
room = join(own, 'kitchen'); box_uv(room, 6)
props = [prop('wooden_cutting_board', -9.6, TOP, -4.6, K * 1.15, .35, 1500), prop('yellow_onion', -8.4, TOP + .35, -4.4, K * 1.25, .4, 2500), prop('yellow_onion', -10.3, TOP + .35, -5.2, K * 1.15, 2.2, 2500),
         prop('pot_enamel_01', 9.6, TOP, -4.3, K * .95, -.6, 5000), prop('jug_01', -5.9, TOP, -6.1, K * 1.05, .9, 4000), prop('potted_plant_04', 1.2, 3.56, WALL + 1.8, K * .95, 0, 9000), prop('brass_pot_01', 3.9, 3.56, WALL + 1.8, K * .8, 1, 4000)]
s = prop('wooden_spoon', -5.9, TOP + .5, -6.1, K * .95, .3, 1200); props.append(s)
for o in props:
    b = [o.matrix_basis @ Vector(c) for c in o.bound_box]; print('PROP', o.name, [round(max(p[i] for p in b) - min(p[i] for p in b), 2) for i in range(3)], len(o.data.polygons))
export('kitchen.glb', [room] + props)
