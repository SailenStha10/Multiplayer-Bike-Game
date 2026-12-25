# Run by Blender: load one model, simplify it, size it for the game and export glTF.
import bpy, sys, math, mathutils

source, target, triangles, size, by = sys.argv[sys.argv.index('--') + 1:]
triangles, size = int(triangles), float(size)
ext = source.lower().rsplit('.', 1)[-1]
if ext == 'blend':
    bpy.ops.wm.open_mainfile(filepath=source)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if ext == 'fbx': bpy.ops.import_scene.fbx(filepath=source)
    elif ext == 'obj': bpy.ops.wm.obj_import(filepath=source)
    else: bpy.ops.import_scene.gltf(filepath=source)

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if not meshes: raise SystemExit('no meshes in ' + source)
for o in bpy.context.scene.objects: o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
if len(meshes) > 1: bpy.ops.object.join()
model = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

count = sum(len(p.vertices) - 2 for p in model.data.polygons)
if count > triangles:
    modifier = model.modifiers.new('thin', 'DECIMATE')
    modifier.ratio = triangles / count
    bpy.ops.object.modifier_apply(modifier=modifier.name)

# Stand it on the ground, centred, at a sensible size. Houses go by width, trees by height.
corners = [mathutils.Vector(c) for c in model.bound_box]
low = [min(c[i] for c in corners) for i in range(3)]
high = [max(c[i] for c in corners) for i in range(3)]
scale = size / max(1e-6, (high[2] - low[2]) if by == 'height' else max(high[0] - low[0], high[1] - low[1]))
model.data.transform(mathutils.Matrix.Translation((-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2])))
model.data.transform(mathutils.Matrix.Scale(scale, 4))
model.data.update()

for image in bpy.data.images:
    if image.size[0] > 512 or image.size[1] > 512:
        k = 512 / max(image.size)
        image.scale(max(1, int(image.size[0] * k)), max(1, int(image.size[1] * k)))

for o in bpy.context.scene.objects: o.select_set(o == model)
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True)
