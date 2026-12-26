"""Shared helpers for the model scripts. Run each script with Blender 5.3:
     blender -b --factory-startup -P cooker.py -- <folder with dumped shapes> <folder with downloads> <assets folder>
   Shapes use the lessons' axes (y up); at(x, y, z) turns them into Blender's (z up)."""
import bpy, bmesh, math, os, sys, random
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True
DUMP, DL, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
at = lambda x, y, z: Vector((x, -z, y))

def fresh(threads=4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.world = bpy.data.worlds.new('w'); return s

def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = False; return m

def only(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]

def obj(name, me, material=None, parent=None):
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if material: me.materials.append(mat(material))
    return o

def mesh(name, verts, faces, material=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.validate(); o = obj(name, me, material)
    for p in me.polygons: p.use_smooth = smooth
    return o

def apply(o, *mods):
    """mods: (type, {settings}). Applied in order."""
    only(o)
    for kind, kw in mods:
        m = o.modifiers.new(kind, kind)
        for k, v in kw.items(): setattr(m, k, v)
        bpy.ops.object.modifier_apply(modifier=m.name)
    return o

def box(name, w, h, d, x, y, z, material, r=.05, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w / 2.1, h / 2.1, d / 2.1), segments=seg, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = obj(name, me, material)
    for p in me.polygons: p.use_smooth = True
    o.rotation_euler = (rot[0], -rot[2], rot[1]); o.location = at(x, y, z); sharp(o); return o

def lathe(name, pts, material, x=0, y=0, z=0, seg=96):
    v, f, n = [], [], len(pts)
    for i in range(seg):
        a = i / seg * math.tau; v += [(r * math.cos(a), r * math.sin(a), h) for r, h in pts]
    for i in range(seg):
        j = (i + 1) % seg; f += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    o = mesh(name, v, f, material); only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.location = at(x, y, z); sharp(o); return o

def sharp(o, deg=35):
    only(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return o

def bake_in(o):
    """Moves an object's placement into its mesh."""
    bpy.context.view_layer.update(); o.data = o.data.copy() if o.data.users > 1 else o.data; o.data.transform(o.matrix_world); o.matrix_world = Matrix(); return o

def dumped(file):
    """Imports a dumped slide: {part name: [objects]}, with split vertices joined again."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(DUMP, file)); out = {}
    for o in [o for o in bpy.context.selected_objects if o.type == 'MESH']:
        part, m = o.name.split('|')[:2]; bake_in(o); o.parent = None
        o.data.materials.clear(); o.data.materials.append(mat(m)); o['m'] = m; out.setdefault(part, []).append(o)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5); bm.to_mesh(o.data); bm.free()
        for k in ('custom_normal',):
            if k in o.data.attributes: o.data.attributes.remove(o.data.attributes[k])
    for e in [o for o in bpy.data.objects if o.type == 'EMPTY']: bpy.data.objects.remove(e)
    return out

def join(obs, name):
    obs = [o for o in obs if o]
    for o in obs: bake_in(o)
    only(*obs)
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; return o

def box_uv(o, scale=1.0):
    """First UV set: flat projection from the nearest side, one repeat for each `scale` units."""
    me = o.data; uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); vs = me.vertices
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for l in p.loop_indices:
            c = vs[me.loops[l].vertex_index].co
            uv.data[l].uv = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][a][0] / scale, [(c.y, c.z), (c.x, c.z), (c.x, c.y)][a][1] / scale

def bake_ao(o, file, size=1024, dist=2.5, samples=48, margin=.003):
    """Second UV set without overlaps, and the soft contact shading painted into it."""
    s = bpy.context.scene; me = o.data; uv = me.uv_layers.new(name='AO'); me.uv_layers.active = uv
    only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new(file, size, size, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
    nodes = []
    for m in me.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; nodes.append((m, n))
    s.world.light_settings.distance = dist; s.cycles.samples = samples; s.cycles.use_denoising = False
    s.render.bake.margin = 6; s.render.bake.use_clear = True
    bpy.ops.object.bake(type='AO', uv_layer='AO')
    for m, n in nodes: m.node_tree.nodes.remove(n)
    save(img, file, 88); me.uv_layers.active = me.uv_layers['UVMap']

def save(img, file, q=85, size=None):
    if size: img.scale(size, size)
    s = bpy.context.scene; s.view_settings.view_transform = 'Raw' if img.colorspace_settings.name == 'Non-Color' else 'Standard'
    s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = q
    s.render.image_settings.color_mode = 'RGB'; img.save_render(os.path.join(OUT, file), scene=s)

def prop(name, x, y, z, k, turn=0, tris=6000, tex=512):
    """A downloaded model, thinned and with smaller pictures, standing at x, y, z. k: scene units in a metre."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(DL, name, name + '.gltf'))
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    for o in ms: bake_in(o); o.parent = None
    for e in [o for o in new if o.type != 'MESH']: bpy.data.objects.remove(e)
    o = join(ms, name); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: apply(o, ('DECIMATE', {'ratio': tris / n}))
    for m in o.data.materials:
        for t in [t for t in m.node_tree.nodes if t.type == 'TEX_IMAGE' and t.image]:
            if t.image.size[0] > tex: t.image.scale(tex, tex)
    o.location = at(x, y, z); o.scale = (k, k, k); o.rotation_euler = (0, 0, turn); return o

def export(file, obs):
    only(*obs)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, file), export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False,
        export_image_format='JPEG', export_jpeg_quality=78, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=13, export_attributes=True)
    print('WROTE', file, round(os.path.getsize(os.path.join(OUT, file)) / 1e6, 2), 'MB', sum(len(o.data.polygons) for o in obs), 'faces')
