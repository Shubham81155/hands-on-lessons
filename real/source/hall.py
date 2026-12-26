"""The crash hall: concrete, a clad wall with a lit control room, columns, lamps, barriers. 1 unit is 1 m."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(3); random.seed(2); F, Z = -1.42, -9.5; own = [box('floor', 90, .2, 44, 0, F - .1, 6, 'concrete', 0)]
v, f = [], []                                                             # ribbed cladding
for i in range(561): x = -42 + i * .15; d = (.0, .0, .09, .09)[i % 4]; v += [at(x, F + 1.1, Z + d), at(x, F + 9, Z + d)]
for i in range(560): f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
own += [mesh('clad', v, f, 'clad', False), box('plinth', 84, 1.1, .3, 0, F + .55, Z + .1, 'concrete', .03), box('stripe', 84, .16, .02, 0, F + 1.0, Z + .27, 'yellow', 0)]
own += [box('room', 13, 2.5, .5, 0, F + 2.75, Z + .3, 'frame', .05), box('lit', 12.6, 2.1, .1, 0, F + 2.75, Z + .53, 'window', 0)]
for i in range(8): own.append(box('bar', .12, 2.2, .16, -6.3 + i * 1.8, F + 2.75, Z + .5, 'frame', .02))
for i in range(9):                                                        # people watching, heads and shoulders
    x = -5.6 + i * 1.4 + random.uniform(-.2, .2); h = random.uniform(-.1, .1)
    own += [lathe('body', [(0, 0), (.36, 0), (.38, .5), (.3, .68), (.1, .76), (0, .76)], ('person', 'person2', 'person3')[i % 3], x, F + 1.75 + h, Z + .8, 20), lathe('head', [(0, .76), (.12, .8), (.17, .94), (.13, 1.08), (0, 1.13)], 'skin', x, F + 1.75 + h, Z + .8, 20)]
for x in (-21, -14, -7.6, 7.6, 14, 21): own += [box('col', .34, 9, .1, x, F + 4.5, Z + .75, 'steel', .01), box('col', .1, 9, .4, x, F + 4.5, Z + .55, 'steel', .01), box('foot', .7, .06, .7, x, F + .03, Z + .75, 'steel', .01)]
own.append(box('beam', 84, .5, .3, 0, F + 7.4, Z + 1, 'steel', .02))
for s in (-1, 1):                                                         # calibration boards
    for i in range(6):
        for j in range(5): own.append(box('chk', .5, .5, .05, s * 11 + (i - 2.5) * .5, F + 1.45 + j * .5, Z + 1.7, 'yellow' if (i + j) % 2 else 'black', 0))
    own += [box('post', .08, 1.3, .08, s * 11 - 1, F + .6, Z + 1.65, 'steel', .01), box('post', .08, 1.3, .08, s * 11 + 1, F + .6, Z + 1.65, 'steel', .01)]
room = join(own, 'hall'); box_uv(room, 4)
P = [prop('concrete_road_barrier', x, F, Z + 3.4, 1, t, 900) for x, t in ((-5.2, .04), (-3.1, -.05), (3.3, .03), (5.5, -.02))]
P += [prop('flood_lights', -8.6, F, Z + 4.2, .9, .5, 9000), prop('tool_cart', 8.8, F, Z + 3.6, 1.15, -.5, 4000)]
for o in P: b = [o.matrix_basis @ Vector(c) for c in o.bound_box]; print('PROP', o.name, [round(max(p[i] for p in b) - min(p[i] for p in b), 2) for i in range(3)], len(o.data.polygons))
export('hall.glb', [room] + P)
