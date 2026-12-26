"""The crash-test car. The lesson's own body shape is cut along the lines of its windows, lamps, doors and bonnet, so that
   every point still crumples by the same rule. UVMap holds the undented x, y; Side holds z and the height band."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
fresh(3); J = json.load(open(os.path.join(DUMP, 'body.json')))
WF, WR, RW = 1.33, -1.27, .325
def box2(x, y, cx, cy, hx, hy, r):
    a, b = abs(x - cx) - hx + r, abs(y - cy) - hy + r; return math.hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r
def glass(x, y, z, s):
    az = abs(z)
    if s < 0: return 1
    if s < 2: u = s - 1; d = max(.16 - u, u - .97) * .4; return max(d, x - .86 + (y - .95) * .35, -1.62 - x, .035 - abs(x + .3), .02 - abs(x + 1.18))
    zt = .80 - (y - .95) * .42; return min(max(.36 - x, x - .97, az - zt + .04), max(-2 - x, x + 1.52, az - zt + .1))
def head(x, y, z, s): return max(box2(abs(z), y, .68, .655, .27, .058, .04), 1.74 + (.7 - y) * .6 - x) if s >= 0 else 1
def tail(x, y, z, s): return max(box2(abs(z), y, .72, .82, .2, .075, .04), x + 1.84) if s >= 0 else 1
def grille(x, y, z, s): return max(box2(abs(z), y, 0, .43, .56, .085, .05), 2.0 - x) if s >= 0 else 1
def trim(x, y, z, s):
    if s < 0: return 1
    d = y - .262
    if s <= 2: d = min(d, min(math.hypot(x - WF, y - RW), math.hypot(x - WR, y - RW)) - .432)
    return d
sst = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))
W = .0065
def gap(x, y, z, s):
    if s < 0: return 1
    if s < 1.02:
        a = max(min(abs(x - .78 + .12 * sst(.6, .3, y)), abs(x + .3)), .27 - y)
        b = max(abs(x + 1.08 - .3 * sst(.75, .25, y)), .27 - y, -1.2 - x); c = max(abs(y - .27), -.85 - x, x - .8); d = max(abs(x - 1.78), .3 - y)
        return min(a, b, c, d) - W
    return min(max(abs(x - 1.86), abs(z) - .72), max(abs(abs(z) - .72), 1.02 - x, x - 1.86)) - W

bm = bmesh.new(); lay = bm.verts.layers.float_vector.new('rest'); ls = bm.verts.layers.float.new('sec')
for b, r, s in zip(zip(*[iter(J['base'])] * 3), zip(*[iter(J['rest'])] * 3), J['sec']): v = bm.verts.new(at(*b)); v[lay] = r; v[ls] = s
bm.verts.ensure_lookup_table()
for t in zip(*[iter(J['idx'])] * 3):
    if len(set(t)) == 3:
        try: bm.faces.new([bm.verts[i] for i in t])
        except ValueError: pass
bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=1.2, angle_shape_threshold=1.2, cmp_seam=False)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
def fine(test, cuts=1):
    e = [e for e in bm.edges if any(test(*v[lay], v[ls]) for v in e.verts)]; bmesh.ops.subdivide_edges(bm, edges=e, cuts=cuts, use_grid_fill=True)
fine(lambda x, y, z, s: s >= 0); fine(lambda x, y, z, s: s >= 0 and (min(abs(head(x, y, z, s)), abs(tail(x, y, z, s)), abs(grille(x, y, z, s))) < .06))
val = lambda f, v: f(*v[lay], v[ls])
def cut(f):
    """Adds edges along the line where f is zero, and says which faces are inside it."""
    vs = {v: val(f, v) for v in bm.verts}; new = []
    for e in list(bm.edges):
        a, b = e.verts; p, q = vs[a], vs[b]
        if p * q < 0 and min(abs(p), abs(q)) > 1e-5 and abs(a[ls] - b[ls]) < .9: _, n = bmesh.utils.edge_split(e, a, p / (p - q)); vs[n] = 0; new.append(n)
    on = new + [v for v, k in vs.items() if v.is_valid and abs(k) <= 1e-5]
    bmesh.ops.connect_verts(bm, verts=list(set(on)))
    return {fc for fc in bm.faces if sum(val(f, v) if v not in vs or vs[v] != 0 else 0 for v in fc.verts) / len(fc.verts) < -1e-7}
names = ['paint', 'glass', 'trim', 'gap', 'lens', 'tail', 'grille', 'bowl', 'under']; k = {n: i for i, n in enumerate(names)}
for f, n in ((trim, 'trim'), (gap, 'gap'), (glass, 'glass'), (head, 'lens'), (tail, 'tail'), (grille, 'grille')):
    inside = cut(f)
    for fc in inside: fc.material_index = k[n] if n != 'gap' or fc.material_index != k['glass'] else fc.material_index
for fc in bm.faces:
    if sum(v[ls] for v in fc.verts) / len(fc.verts) < 0: fc.material_index = k['under']
def sink(n, depth, keep=None):
    """Pushes an area in, leaving walls; keep leaves a copy at the surface as another material."""
    fs = [f for f in bm.faces if f.material_index == k[n]]
    if not fs: print('EMPTY', n); return
    if keep: g = bmesh.ops.duplicate(bm, geom=fs)
    r = bmesh.ops.extrude_face_region(bm, geom=fs); vs = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]; bm.normal_update()
    nm = {v: v.normal.copy() for v in vs}
    for v in vs: v.co -= nm[v] * depth
    bmesh.ops.delete(bm, geom=[f for f in fs if f.is_valid], context='FACES_ONLY')
    if keep:
        for f in g['geom']:
            if isinstance(f, bmesh.types.BMFace): f.material_index = k[keep]
sink('gap', .016); sink('glass', .014); sink('grille', .035)
for f in [f for f in bm.faces if f.material_index == k['lens']]: f.material_index = k['bowl']
sink('bowl', .05, 'lens'); sink('tail', .006)
me = bpy.data.meshes.new('body'); u1 = bm.loops.layers.uv.new('UVMap'); u2 = bm.loops.layers.uv.new('Side')
for fc in bm.faces:
    fc.smooth = True
    for l in fc.loops: r = l.vert[lay]; l[u1].uv = (r[0], r[1]); l[u2].uv = (r[2], l.vert[ls])
bm.to_mesh(me); bm.free()
for a in ('rest', 'sec'): me.attributes.remove(me.attributes[a])
body = obj('body', me)
for n in names: me.materials.append(mat(n))
sharp(body, 40)
def tag(o):
    for n in ('UVMap', 'Side'): o.data.uv_layers.get(n) or o.data.uv_layers.new(name=n)
    return o
ex = []
for s in (-1, 1):
    for x in (-.17, -.95): ex.append(box('handle', .17, .03, .03, x, .835, s * .893, 'chrome', .012, 3))
    m = box('mirror', .11, .12, .2, .66, 1.0, s * .99, 'shell', .045, 4); ex += [m, box('stalk', .05, .03, .16, .69, .955, s * .9, 'trim', .01), box('look', .01, .085, .15, .603, 1.0, s * .99, 'chrome', .004)]
    for x in (.18, -.72):
        ex += [box('seat', .5, .14, .46, x + .06, .5, s * .36, 'cloth', .05, 3), box('back', .13, .62, .46, x - .24, .82, s * .36, 'cloth', .05, 3, (0, 0, .16)), box('rest', .09, .17, .26, x - .34, 1.2, s * .36, 'cloth', .04, 3, (0, 0, .12))]
    ex.append(lathe('bulb', [(0, .03), (.03, .028), (.05, .0), (.052, -.03)], 'chrome', 0, 0, 0, 24)); ex[-1].rotation_euler = (0, math.pi / 2, 0); ex[-1].location = at(1.93, .655, s * .62)
ex += [box('dash', .3, .18, 1.36, .78, .86, 0, 'trim', .06, 3), box('floor', 2.3, .05, 1.4, -.3, .32, 0, 'under', 0), box('bar', .03, .015, 1.0, 2.0, .43, 0, 'chrome', .006), box('bar', .03, .015, 1.0, 2.0, .39, 0, 'chrome', .006), box('bar', .03, .015, 1.0, 2.0, .47, 0, 'chrome', .006)]
bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.018, major_segments=32, minor_segments=8); w = bpy.context.object; w.data.materials.append(mat('trim')); w.location = at(.55, .93, -.36); w.rotation_euler = (0, math.radians(68), 0); ex.append(w)
for o in ex: tag(o)
car = join([body] + ex, 'body')

# Wheel: grooved tyre, five double spokes, disc and caliper. Axle along z.
P = [(.215, -.1), (.232, -.106), (.27, -.11), (.3, -.103), (.316, -.09), (.324, -.074), (.325, -.052), (.3165, -.05), (.3165, -.042), (.325, -.04), (.326, -.012), (.3165, -.01), (.3165, .01)]
P = P[:-1] + [(r, -z) for r, z in reversed(P[:-1])]; seg = 160; v, f = [], []
for i in range(seg):
    a = i / seg * math.tau
    for r, z in P: q = r - (.007 if i % 4 == 0 and abs(z) < .09 and r > .31 else 0); v.append((q * math.cos(a), z, q * math.sin(a)))
n = len(P)
for i in range(seg):
    for j in range(n - 1): f.append((i * n + j, i * n + j + 1, (i + 1) % seg * n + j + 1, (i + 1) % seg * n + j))
def turned(name, pts, m, seg=64): o = lathe(name, pts, m, 0, 0, 0, seg); o.rotation_euler = (math.pi / 2, 0, 0); return o
tyre = mesh('tyre', v, f, 'tyre'); sharp(tyre, 30); ws = [tyre]
only(tyre); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
ws += [turned('rim', [(.2, -.1), (.226, -.102), (.228, -.092), (.212, -.085), (.2, -.02), (.2, .02), (.212, .085), (.228, .092), (.226, .102), (.2, .1), (.192, .08), (.188, 0), (.192, -.08), (.2, -.1)], 'alloy', 96),
       turned('disc', [(.05, -.012), (.155, -.012), (.155, .012), (.05, .012), (.05, -.012)], 'disc'), turned('hub', [(0, -.09), (.035, -.09), (.05, -.075), (.058, -.03), (.058, .03), (.05, .075), (.035, .09), (0, .09)], 'alloy', 40), turned('well', [(0, -.004), (.19, -.004), (.19, .004), (0, .004)], 'trim')]
for s in (-1, 1):
    for i in range(5):
        for o in (-.15, .15):
            a = i / 5 * math.tau + o; b = box('spoke', .16, .026, .024, math.cos(a) * .125, math.sin(a) * .125, s * .078, 'alloy', .008, 3); b.rotation_euler = (0, -(a + o * .55), 0); ws.append(b)
        a = (i + .5) / 5 * math.tau; ws.append(box('nut', .014, .014, .012, math.cos(a) * .036, math.sin(a) * .036, s * .09, 'chrome', .003))
wheel = join(ws, 'wheel')
export('car.glb', [car, wheel])
