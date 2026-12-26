"""Rooms that slides share. In each, y = 0 is the top of the bench the experiment stands on, in the middle of it.
   K: scene units in a metre for the props on the bench; the wall behind is W units back."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
which = sys.argv[-1] if sys.argv[-1] in ('classroom', 'study', 'workshop', 'lab', 'clocks', 'dining') else None

def shell(wall, bench='oak', W=-13, wide=80, deep=25, front=17, dado=None):
    """Bench and wall; the bench ends before the wall, as a table does."""
    own = [box('bench', wide, 1.2, deep, 0, -.6, front - deep / 2, bench, .15, 3), box('wall', 120, 60, .5, 0, 14, W - .25, wall, 0), box('floor', 120, .5, 60, 0, -16, W + 20, 'floor', 0)]
    if dado: own += [box('dado', 120, 13, .3, 0, -9.5 + 4, W + .1, dado, .05), box('rail', 120, .5, .6, 0, 1.2, W + .2, dado, .1)]
    return own
def window(x, y, w, h, W):
    o = [box('pane', w, h, .1, x, y, W + .1, 'day', 0)]
    for a, b, c, d in ((0, h / 2, w + .8, .5), (0, -h / 2, w + .8, .5), (-w / 2, 0, .5, h), (w / 2, 0, .5, h), (0, 0, .3, h), (0, h * .15, w, .3)): o.append(box('bar', c, d, .5, x + a, y + b, W + .3, 'white', .06))
    return o + [box('sill', w + 2, .4, 1.4, x, y - h / 2 - .4, W + .7, 'white', .08)]
def books(x, y, z, n, k=1.0):
    o = []
    for i in range(n):
        t, h, d = random.uniform(.28, .6) * k, random.uniform(2, 2.9) * k, random.uniform(1.5, 1.9) * k; x += t / 2
        o.append(box('book', t * .94, h, d, x, y + h / 2, z, random.choice(('book1', 'book2', 'book3', 'book4')), .04)); x += t / 2
    return o
def jar(x, y, z, h, r, m): return [lathe('jar', [(0, .03), (r * .9, .03), (r, .1), (r, h * .75), (r * .5, h * .9), (r * .5, h), (r * .44, h), (r * .44, h * .9), (r * .93, h * .74), (r * .93, .12), (0, .08)], 'glass', x, y, z, 32), lathe('fill', [(0, .1), (r * .9, .12), (r * .9, h * .5), (0, h * .5)], m, x, y, z, 28)]

def classroom():
    W = -15; own = shell('plaster', W=W, dado='green')
    own += [box('frame', 31, 11.5, .5, 1, 8, W + .3, 'oak', .1), box('board', 29.6, 10.2, .2, 1, 8, W + .5, 'board', 0), box('tray', 30, .3, 1, 1, 2.2, W + .9, 'oak', .05)]
    for i, m in enumerate(('white', 'gold', 'white')): own.append(box('chalk', .9, .22, .22, 4 + i * 1.5, 2.45, W + 1, m, .08))
    own += window(-24, 8.5, 9, 13, W) + [box('chart', 6, 8, .06, 22, 8.6, W + .1, 'paper', 0)]
    for r in range(5):
        for c in range(4): own.append(box('cell', 1.05, 1.05, .04, 20.1 + c * 1.27, 11.4 - r * 1.35, W + .16, ('book1', 'book2', 'book3', 'gold')[(r + c) % 4], 0))
    own += books(13, 0, -6.6, 7); own += [box('pen', .16, .16, 2.6, -12.6, .1, 2.6, 'gold', .05, rot=(0, .5, 0))]
    return own, [prop('wall_clock', -16.4, 10.5, W + .1, 13, 0, 5000, 512), prop('potted_plant_04', -13.5, 0, -6.4, 14, .5, 6000)], 5
def study():
    W = -9.5; own = shell('paper2', 'walnut', W=W); 
    for y in (-3, 2.2, 7.4):
        own.append(box('shelf', 70, .4, 3.4, 0, y, W + 1.8, 'walnut', .06))
        x = -21
        while x < 19:
            if random.random() < .25: x += random.uniform(1.4, 3.2); continue
            n = random.randint(4, 9); b = books(x, y + .2, W + 1.9, n, 1.15); own += b; x += n * .53 + random.uniform(.2, .6)
    for x in (-22, -7.4, 7.4, 22): own.append(box('side', .5, 24, 3.6, x, 5, W + 1.8, 'walnut', .06))
    return own, [prop('marble_bust_01', -9.8, 0, -4.6, 13, .5, 6000), prop('desk_lamp_arm_01', 8.9, 0, -4.6, 11, 2.6, 6000), prop('book_encyclopedia_set_01', 13, 0, -3.8, 15, -.3, 4000)], 5
def workshop():
    W = -12; own = shell('brick', W=W); own.append(box('peg', 34, 11, .3, 2, 8, W + .3, 'ply', .06))
    for i in range(9):                                                                  # spanners in order of size
        x, s = -11.5 + i * 1.7, 1 + i * .13; own += [box('bar', .34 * s, 2.7 * s, .16, x, 8.6, W + .6, 'steel', .06)]
        for e in (-1, 1): own.append(lathe('eye', [(.2 * s, 0), (.46 * s, 0), (.46 * s, .22), (.2 * s, .22), (.2 * s, 0)], 'steel', x, 8.6 + e * 1.45 * s, W + .5, 20)); own[-1].rotation_euler = (math.pi / 2, 0, 0)
    for i in range(6):                                                                  # screwdrivers
        x = 5.2 + i * 1.5; own += [lathe('grip', [(0, 0), (.24, .05), (.3, .4), (.26, 1.3), (.1, 1.5), (0, 1.5)], ('red', 'gold', 'blue')[i % 3], x, 9.4, W + .8, 16), lathe('rod', [(.07, -2.2), (.07, 0)], 'steel', x, 9.4, W + .8, 10)]
    own += [box('shelf', 34, .4, 2.6, 2, 4, W + 1.4, 'oak', .06)] + [q for i in range(8) for q in jar(-12 + i * 1.8, 4.2, W + 1.5, 1.9, .6, ('brass', 'dark', 'steel')[i % 3])] + window(-24, 9, 8, 11, W)
    return own, [prop('metal_toolbox', 9.6, 0, -6.2, 13, -.35, 5000), prop('bench_vice_01', -10.6, 0, -5.6, 13, .6, 7000), prop('hand_plane_no4', 13.5, 0, -2.6, 15, .7, 5000), prop('cross_pein_hammer', -13.8, .2, -2.4, 15, 1.1, 2500)], 5
def lab():
    W = -13; own = shell('white2', 'bench', W=W); own += [box('splash', 90, 4.4, .2, 0, 2.2, W + .1, 'tile', 0)]
    for y in (6.4, 11):
        own.append(box('shelf', 44, .35, 3, 3, y, W + 1.6, 'white', .05))
        for i in range(16):
            x = -17 + i * 2.6 + random.uniform(-.3, .3); own += jar(x, y + .18, W + 1.6, random.uniform(2.1, 3.3), random.uniform(.6, .95), ('blue', 'gold', 'red', 'green', 'white')[random.randrange(5)])
    own += window(-27, 9, 9, 12, W)
    return own, [prop('vintage_microscope', -9.8, 0, -5.6, 14, .7, 7000), prop('chemistry_set', 10.5, 0, -6, 15, -.3, 9000), prop('bunsen_burner', -12.6, 0, -3.4, 14, 0, 3000), prop('retro_multimeter', 13.8, 0, -3, 14, -.5, 3000)], 5
def clocks():
    W = -12; own = shell('paper2', 'walnut', W=W, dado='walnut'); P = []
    for i, (x, y, k) in enumerate(((-15, 6, 15), (-9, 9, 11), (-3.4, 5.4, 13), (2.6, 8.6, 14), (8, 5, 11), (13.6, 7.4, 16))): P.append(prop('wall_clock', x, y, W + .1, k, 0, 2500, 256))
    return own, P + [prop('mantel_clock_01', -12, 0, -6.2, 13, .4, 6000), prop('alarm_clock_01', 12.5, 0, -4.6, 18, -.5, 5000), prop('vintage_grandfather_clock_01', 21, -14, W + 2.6, 13, -.1, 7000)], 5
def dining():
    """Floor at y = 0: here the table is the experiment."""
    W = -15; own = [box('floor', 90, .4, 60, 0, -.2, 5, 'parquet', 0), box('wall', 100, 40, .5, 0, 20, W - .25, 'paper2', 0), box('dado', 100, 5, .3, 0, 2.5, W + .1, 'white', .05), box('rail', 100, .4, .6, 0, 5.1, W + .2, 'white', .1), box('skirt', 100, 1, .5, 0, .5, W + .2, 'white', .1)]
    own += [lathe('rug', [(0, .06), (9.6, .06), (9.6, .1), (0, .1)], 'rug', .3, 0, 0, 96), lathe('rug', [(8.4, .11), (9, .11)], 'gold', .3, 0, 0, 96)] + window(-19, 13, 8, 14, W)
    return own, [prop('painted_wooden_cabinet', 11.5, 0, W + 3, 7.5, 0, 7000), prop('fancy_picture_frame_01', 0, 12, W + .3, 9, 0, 4000), prop('dining_chair_02', -9.5, 0, -7.5, 7.5, .7, 5000), prop('dining_chair_02', 8.6, 0, -8.2, 7.5, -.6, 5000), prop('antique_ceramic_vase_01', -12, 0, W + 3, 11, 0, 4000)], 5
for n in ([which] if which else ['classroom', 'study', 'workshop', 'lab', 'clocks', 'dining']):
    fresh(2); random.seed(5); own, P, u = globals()[n]()
    for o in P: b = [o.matrix_basis @ Vector(c) for c in o.bound_box]; print('PROP', n, o.name, 'size', [round(max(p[i] for p in b) - min(p[i] for p in b), 1) for i in (0, 2, 1)], 'foot', round(min(p.z for p in b), 2))
    r = join(own, n); box_uv(r, u); export(n + '.glb', [r] + P)
