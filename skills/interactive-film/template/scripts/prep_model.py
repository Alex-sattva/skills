# Blender script: turn a downloaded model, or a model Claude builds in a Blender script, into a small clean .glb.
#
#   blender -b --factory-startup -P prep_model.py -- <in> <out.glb> [--height 0.5] [--tris 12000]
#                                                    [--pose ACTION:FRAME] [--keep-anim] [--textures 1024]
#
# <in> is .glb / .gltf / .fbx / .obj / .blend, or a .py Blender script that builds the model in an empty scene.
# --textures N keeps the model's own textures, scaled down to N pixels at most (for the realistic look).
# Without it, textures are stripped and only material names are kept (the film recolours or redraws it).
#
# What it does, in order:
#   1. Imports .glb / .gltf / .fbx / .obj / .blend (for a .blend, everything in it).
#   2. Keeps meshes (and their armature only with --keep-anim). Lights, cameras and empties go.
#   3. --pose bakes one frame of one action into the mesh, then drops the rig. Most figures want this:
#      a static pose is cheaper, and the ink pass draws it exactly.
#   4. Applies every transform, then decimates each mesh so the whole model is about --tris triangles.
#   5. Strips textures. The ink only reads shape and light, never colour, so images are dead weight.
#      Material NAMES are kept, so the site can give each part its own tone (see kit.model's `parts`).
#   6. Puts the origin at the bottom centre and scales the model to --height (scene units, metres).
#   7. Exports a .glb and prints one JSON line with what it wrote.
import bpy, sys, os, json, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    print('usage: blender -b --factory-startup -P prep_model.py -- <in> <out.glb> [--height H] [--tris N] [--pose ACTION:FRAME] [--keep-anim]')
    sys.exit(2)
src, out = argv[0], argv[1]
opt = {'height': None, 'tris': 12000, 'pose': None, 'keep_anim': False, 'textures': 0}
i = 2
while i < len(argv):
    a = argv[i]
    if a == '--height': opt['height'] = float(argv[i + 1]); i += 2
    elif a == '--tris': opt['tris'] = int(argv[i + 1]); i += 2
    elif a == '--pose': opt['pose'] = argv[i + 1]; i += 2
    elif a == '--keep-anim': opt['keep_anim'] = True; i += 1
    elif a == '--textures': opt['textures'] = int(argv[i + 1]); i += 2
    else: print('unknown option', a); sys.exit(2)

# ---- 1. import into an empty scene ------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
ext = os.path.splitext(src)[1].lower()
if ext in ('.glb', '.gltf'): bpy.ops.import_scene.gltf(filepath=src)
elif ext == '.fbx': bpy.ops.import_scene.fbx(filepath=src)
elif ext == '.obj': bpy.ops.wm.obj_import(filepath=src)
elif ext == '.blend':
    with bpy.data.libraries.load(src, link=False) as (data_from, data_to): data_to.objects = data_from.objects
    for o in data_to.objects:
        if o is not None: bpy.context.scene.collection.objects.link(o)
elif ext == '.py':
    # a model written as a Blender script: it builds its objects into the empty scene
    exec(compile(open(src).read(), src, 'exec'), {'bpy': bpy, '__name__': '__main__', '__file__': src})
else:
    print('cannot import', ext); sys.exit(2)

scene = bpy.context.scene
def objs(kind): return [o for o in scene.objects if o.type == kind]
# The glTF importer adds a mesh (an icosphere) only to display bones. It is not part of the model: drop it.
for shape in {pb.custom_shape for a in objs('ARMATURE') for pb in a.pose.bones if pb.custom_shape}:
    if shape.name in scene.objects: bpy.data.objects.remove(shape, do_unlink=True)

# ---- 2/3. rigs: bake a pose, or keep the rig for animation ------------------
arms = objs('ARMATURE')
if opt['pose'] and arms:
    name, _, frame = opt['pose'].partition(':')
    act = bpy.data.actions.get(name)
    if not act:
        print('no action named', repr(name), '- actions:', [a.name for a in bpy.data.actions]); sys.exit(2)
    for a in arms:
        a.animation_data_create(); a.animation_data.action = act
    scene.frame_set(int(frame or 1))
    bpy.context.view_layer.update()
    for m in objs('MESH'):
        if any(md.type == 'ARMATURE' for md in m.modifiers):
            deps = bpy.context.evaluated_depsgraph_get()
            me = bpy.data.meshes.new_from_object(m.evaluated_get(deps), preserve_all_data_layers=True, depsgraph=deps)
            for md in list(m.modifiers):
                if md.type == 'ARMATURE': m.modifiers.remove(md)
            old = m.data; m.data = me
            mw = m.matrix_world.copy(); m.parent = None; m.matrix_world = mw
            if old.users == 0: bpy.data.meshes.remove(old)
    for a in arms: bpy.data.objects.remove(a, do_unlink=True)
    arms = []
elif opt['pose'] and not arms:
    print('note: --pose given but the model has no rig; ignored')

keep = {'MESH'} | ({'ARMATURE'} if opt['keep_anim'] else set())
for o in list(scene.objects):
    if o.type not in keep: bpy.data.objects.remove(o, do_unlink=True)
if not opt['keep_anim']:
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
meshes = objs('MESH')
if not meshes: print('no meshes in', src); sys.exit(2)

# ---- 4. apply transforms, decimate -------------------------------------------
# Unparent (keeping the world position) so transforms can be applied; a skinned mesh stays on its rig.
for m in meshes:
    if m.parent and m.parent.type != 'ARMATURE':
        mw = m.matrix_world.copy(); m.parent = None; m.matrix_world = mw
bpy.ops.object.select_all(action='DESELECT')
for m in meshes:
    if not (m.parent and m.parent.type == 'ARMATURE'): m.select_set(True)
if bpy.context.selected_objects:
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Join every unrigged part into one mesh: one draw call per material instead of one per part.
if not opt['keep_anim']:
    loose = [m for m in objs('MESH') if not (m.parent and m.parent.type == 'ARMATURE')]
    if len(loose) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for m in loose: m.select_set(True)
        bpy.context.view_layer.objects.active = loose[0]
        bpy.ops.object.join()
    meshes = objs('MESH')

def tri_count(m): return sum(len(p.vertices) - 2 for p in m.data.polygons)
before = sum(tri_count(m) for m in meshes)
if before > opt['tris'] and not opt['keep_anim']:
    ratio = max(.02, opt['tris'] / before)
    for m in meshes:
        d = m.modifiers.new('decimate', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = m
        bpy.ops.object.modifier_apply(modifier=d.name)
after = sum(tri_count(m) for m in meshes)

# ---- 5. textures: keep them scaled down (realistic look), or strip them (keep material names) -------
if opt['textures']:
    N = opt['textures']
    for img in list(bpy.data.images):
        w, h = img.size[0], img.size[1]
        if w and h and max(w, h) > N:
            f = N / max(w, h); img.scale(max(1, int(w * f)), max(1, int(h * f)))
        if img.size[0]: img.pack()
else:
    for mat in bpy.data.materials:
        if not mat.node_tree: continue
        nt = mat.node_tree
        for n in list(nt.nodes):
            if n.type == 'TEX_IMAGE': nt.nodes.remove(n)
    for img in list(bpy.data.images): bpy.data.images.remove(img)
# a part with no material gets one, so every part has a name the site can address
for m in meshes:
    if not m.data.materials: m.data.materials.append(bpy.data.materials.new('default'))

# ---- 6. origin at the bottom centre, scale to height --------------------------
def world_bounds():
    lo = Vector((1e9, 1e9, 1e9)); hi = -lo
    deps = bpy.context.evaluated_depsgraph_get()
    for m in objs('MESH'):
        ev = m.evaluated_get(deps)
        for c in ev.bound_box:
            w = m.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    return lo, hi
lo, hi = world_bounds()
size = hi - lo
s = (opt['height'] / size.z) if (opt['height'] and size.z > 0) else 1.0
root = bpy.data.objects.new('model', None); scene.collection.objects.link(root)
for o in scene.objects:
    if o is root or o.parent: continue
    o.parent = root
root.location = Vector((-(lo.x + hi.x) / 2 * s, -(lo.y + hi.y) / 2 * s, -lo.z * s))
root.scale = (s, s, s)
bpy.context.view_layer.update()
lo, hi = world_bounds()

# ---- 7. export -----------------------------------------------------------------
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_image_format='AUTO' if opt['textures'] else 'NONE', export_materials='EXPORT',
    export_yup=True, export_apply=not opt['keep_anim'], export_animations=opt['keep_anim'],
    export_skins=opt['keep_anim'], export_texcoords=bool(opt['textures']), export_normals=True, use_selection=False,
)
mats = sorted({s.material.name for m in objs('MESH') for s in m.material_slots if s.material})
print('PREP_RESULT ' + json.dumps({
    'out': out, 'tris_before': before, 'tris': after, 'materials': mats,
    'size_m': dict(zip(("width", "depth", "height"), (round(v, 3) for v in (hi - lo)))), 'animations': [a.name for a in bpy.data.actions] if opt['keep_anim'] else [],
    'bytes': os.path.getsize(out),
}))
