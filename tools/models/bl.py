import bpy, numpy as np, math
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 32; s.cycles.use_denoising = False; s.render.threads_mode='AUTO'
    return s
def B(p): p = np.asarray(p); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def U(p): p = np.asarray(p); return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
def mesh(name, v, faces, smooth=True, uv=None):
    used = np.unique(np.concatenate([np.asarray(f) for f in faces])); remap = -np.ones(len(v), int); remap[used] = np.arange(len(used))
    m = bpy.data.meshes.new(name); m.from_pydata(B(np.asarray(v)[used]).tolist(), [], [[int(remap[i]) for i in f] for f in faces]); m.update()
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); o['orig'] = used.tolist() if len(used) < 60000 else []
    return o
def coords(o, dep=False):
    if dep: e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.data
    else: m = o.data
    a = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def color(o, c, rough=.8, alpha=None):
    m = bpy.data.materials.new(o.name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    o.data.materials.clear(); o.data.materials.append(m); return m
def studio(target=(0, 0, .95), dist=6, fov=22, yaw=0, res=(500, 900), path='/tmp/o.png', h=None, samples=None):
    s = bpy.context.scene
    if 'cam' not in bpy.data.objects:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c
        for n, p, e, sz in (('k', (2.5, -4, 4), 260, 2.5), ('f', (-4, -3, 2), 90, 4), ('r', (1, 4, 3.5), 160, 2)):
            l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = sz; o = bpy.data.objects.new(n, l); o.location = p; o.rotation_euler = (Vector((0, 0, 1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(o)
        w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .79, .77, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
        s.view_settings.view_transform = 'Standard'
    c = bpy.data.objects['cam']; t = Vector(target); a = math.radians(yaw)
    c.location = t + Vector((math.sin(a) * dist, -math.cos(a) * dist, (h or 0))); c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = math.radians(fov)
    s.render.resolution_x, s.render.resolution_y = res; s.render.filepath = path
    if samples: s.cycles.samples = samples
    bpy.ops.render.render(write_still=True)
