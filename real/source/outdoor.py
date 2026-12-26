"""Wide places that slides stand in: ice rink, race circuit, desert, launch field. y = 0 is the ground."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise
which = sys.argv[-1]
def land(name, w, d, z, material, bump=0, n=60, flat=8):
    """Ground, level near the middle and rolling further out."""
    v, f = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, q = (i / n - .5) * w, z + (j / n - .5) * d; far = min(1, max(0, (max(abs(x) - flat * 1.6, abs(q) - flat)) / 14)); v.append(at(x, bump * far * (noise.noise((x * .06, q * .06, 3)) + .4 * noise.noise((x * .2, q * .2, 7))), q))
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + n + 1, a + n + 2, a + 1))
    return mesh(name, v, f, material)
def crowd(x0, x1, y, z, rows, step, rise, k=1.0):
    o = [box('step', x1 - x0 + 2, rise * .9, step * .95, (x0 + x1) / 2, y + r * rise, z - r * step, 'stand', .03) for r in range(rows)]
    for r in range(rows):
        x = x0
        while x < x1:
            x += random.uniform(.9, 1.3) * k
            if random.random() < .15: continue
            c = random.choice(('coat1', 'coat2', 'coat3', 'coat4', 'white')); h = y + r * rise + rise * .4; zz = z - r * step
            o += [lathe('body', [(0, 0), (.4 * k, 0), (.42 * k, .6 * k), (.12 * k, .95 * k), (0, .95 * k)], c, x, h, zz, 8), lathe('head', [(0, .9 * k), (.2 * k, 1.0 * k), (.22 * k, 1.2 * k), (0, 1.42 * k)], random.choice(('skin', 'skin2')), x, h, zz, 8)]
    return o
def lamps(x0, x1, n, y, z): return [box('lamp', 3.4, .16, .7, x0 + (x1 - x0) * i / (n - 1), y, z, 'lamp', .05) for i in range(n)]
def rink():
    own = [box('ice', 130, .3, 60, 0, -.15, -6, 'ice', 0)]
    for z, m in ((-9, 'red'), (-11.4, 'blue'), (-16, 'blue')): own.append(box('line', 130, .02, .22, 0, .012, z, m, 0))
    for x in (-19, 19):
        for r, m, h in ((3.6, 'blue', .014), (2.4, 'white', .02), (1.2, 'red', .026), (.35, 'white', .032)): own.append(lathe('ring', [(0, h), (r, h)], m, x, 0, -13.6, 48))
    own += [box('board', 130, 2.2, .3, 0, 1.1, -20, 'white', .05), box('cap', 130, .22, .5, 0, 2.3, -20, 'blue', .05), box('kick', 130, .3, .34, 0, .15, -19.95, 'red', 0)]
    for i in range(12): own.append(box('ad', 6.4, 1.2, .05, -52 + i * 9.4, 1.25, -19.8, ('blue', 'red', 'coat3')[i % 3], .02)); own.append(box('adt', 4, .28, .05, -52 + i * 9.4, 1.3, -19.76, 'white', 0))
    return own + crowd(-34, 34, 1.2, -22.5, 6, 1.5, .95) + lamps(-34, 34, 9, 15, -20) + [box('truss', 130, .3, .3, 0, 15.8, -20, 'steel', .02)], [], 4
def circuit():
    own = [land('grass', 200, 150, -30, 'grass', 1.6, 60, 16), box('road', 200, .06, 9, 0, .06, -21, 'asphalt', 0)]
    for z in (-16.4, -25.6):
        for i in range(60): own.append(box('kerb', 1.5, .12, .7, -45 + i * 1.5, .1, z, 'red' if i % 2 else 'white', .02))
    own += [box('wall', 110, 1.3, .4, 0, .65, -28, 'white', .04)] + [box('ad', 7, .9, .05, -48 + i * 10.6, .7, -27.77, ('blue', 'red', 'gold')[i % 3], .02) for i in range(10)]
    own += crowd(-24, 14, 2, -31, 7, 1.7, 1.1, 1.05) + [box('roof', 42, .3, 13, -5, 13.5, -36, 'white', .08, rot=(.08, 0, 0))] + [box('col', .4, 13, .4, x, 6.6, -41, 'steel', .03) for x in (-25, -15, -5, 5, 15)]
    for i in range(12):                                                         # flags
        x = -40 + i * 7.4; own.append(box('pole', .12, 6.5, .12, x, 3.2, -28.8, 'steel', .02)); v = [at(x + .1 + u * 2.4, 6.3 - w * 1.4, -28.8 + .25 * math.sin(u * 5 + i)) for w in (0, 1) for u in (0, .2, .4, .6, .8, 1)]; own.append(mesh('flag', v, [(k, k + 1, k + 7, k + 6) for k in range(5)], ('red', 'blue', 'gold', 'white')[i % 4]))
    P = [prop('old_tyre', 13 + (i % 3) * 1.7, (i // 3) * .55, -13.5 + (i % 2) * .3, 2.4, i, 500, 256) for i in range(6)]
    for t in P: t.rotation_euler = (math.pi / 2, 0, t.rotation_euler[2])
    return own, P + [prop('shrub_01', x, 0, z, k, x, 3500) for x, z, k in ((-24, -12, 5), (25, -13, 6), (31, -10, 5))], 9
def desert():
    own = [land('sand', 220, 150, -36, 'sand', 3.2, 80, 9)]
    for i in range(8): own += [box('post', .14, 1.3, .14, -42 + i * 12, .6, -10.5, 'white', .02), box('mark', .5, .34, .06, -42 + i * 12, 1.2, -10.4, 'red', .02)]
    own += [box('hut', 8, 3.4, 4, 19, 1.7, -21, 'white', .08), box('roof', 9, .3, 5, 19, 3.5, -21, 'red', .05), box('win', 4.4, 1.1, .1, 18.4, 2.1, -18.97, 'glassy', .02)]
    return own, [prop('boulder_01', x, -.2, z, k, x, 2500) for x, z, k in ((-17, -13, 2.4), (-26, -22, 5), (8, -25, 4))] + [prop('namaqualand_boulder_02', x, -.2, z, k, z, 2500) for x, z, k in ((13, -12, 1.2), (30, -30, 3))] + [prop('shrub_01', x, 0, z, k, x, 2500) for x, z, k in ((-10, -12, 1.8), (5, -15, 2.2), (-31, -15, 2.6))], 7
def pad():
    own = [box('ground', 200, .4, 150, 0, -.2, -40, 'concrete', 0)]
    for i in range(14): own.append(box('dash', 2.6, .02, .3, -45 + i * 7, .02, -9, 'gold', 0)); own += [lathe('light', [(0, .3), (.18, .26), (.22, 0)], 'lamp2', -45 + i * 7, 0, -11.5, 10)]
    for x, w, h, z in ((-27, 14, 12, -34), (-10, 9, 6, -36), (7, 12, 8, -38), (27, 17, 15, -36)):
        own.append(box('bld', w, h, 8, x, h / 2, z, 'grey', .1))
        for r in range(int(h / 2)):
            for c in range(int(w / 1.7)):
                if random.random() < .55: own.append(box('w', .8, .7, .05, x - w / 2 + 1.2 + c * 1.65, 1.3 + r * 1.9, z + 4.03, 'lit', 0))
    for x in (-19, 15): own += [box('mast', .3, 17, .3, x, 8.5, -24, 'steel', .03), box('head', 3, 1.2, .5, x, 17, -23.8, 'dark', .05)] + [box('spot', .8, .8, .1, x - 1 + k, 17, -23.5, 'lamp', .03) for k in (0, 1, 2)]
    return own, [prop('portable_generator', 7.8, 0, -7, 2.6, -.5, 5000), prop('small_lpg_tank', 10.4, 0, -6, 2.6, 0, 2500), prop('small_lpg_tank', 11.6, 0, -6.6, 2.6, 1, 2500)], 6
fresh(3); random.seed(7); own, P, u = globals()[which]()
for o in P: b = [o.matrix_basis @ Vector(c) for c in o.bound_box]; print('PROP', which, o.name, 'size', [round(max(p[i] for p in b) - min(p[i] for p in b), 1) for i in (0, 2, 1)], 'foot', round(min(p.z for p in b), 2))
r = join(own, which); box_uv(r, u); export(which + '.glb', [r] + P)
