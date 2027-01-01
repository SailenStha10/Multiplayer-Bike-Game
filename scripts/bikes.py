# Gets a modelled bike ready for the game; run by build-bikes.mjs inside Blender with the bike's .blend open.
# Parts that never move are joined, every plain material becomes one that looks its colour up in a small
# palette (one draw call instead of sixteen), and each part gets two lighter copies for the distance.
import sys
import bpy
from mathutils import Matrix

out, palette, collection = sys.argv[sys.argv.index('--') + 1:][:3]
parts = bpy.data.collections[collection].objects
OWN = {'paint', 'tyre', 'leather', 'decal', 'gauge', 'lcd', 'navigator', 'glass', 'dial_glass', 'lamp_head', 'lamp_tail', 'lamp_left', 'lamp_right', 'mirror'}
JOIN = {'steer': ['throttle', 'lever_brake', 'lever_clutch'], 'body': ['pedal_brake', 'lever_gear', 'stand_centre']}
LEVELS = (('_far', 0.3), ('_tiny', 0.07))
WHOLE = ('gauge', 'headlight', 'mirror', 'tank_name')

# At rest, as modelled: the .blend itself is left in the middle of its demonstration.
for o in parts:
    o.animation_data_clear()
    r = list(o['rest'])
    o.matrix_basis = Matrix([r[i:i + 4] for i in range(0, 16, 4)])
    o.hide_viewport = o.hide_render = False
    o.hide_set(False)
bpy.context.view_layer.update()

for into, names in JOIN.items():
    bpy.ops.object.select_all(action='DESELECT')
    for n in names:
        parts[n].select_set(True)
    parts[into].select_set(True)
    bpy.context.view_layer.objects.active = parts[into]
    bpy.ops.object.join()

plain = sorted((m for m in bpy.data.materials if m.name.startswith('re_') and m.name[3:] not in OWN and m.users), key=lambda m: m.name)
CELL, size = 4, 4 * len(plain)
colours, surfaces = [bpy.data.images.new(n, size, CELL) for n in ('palette', 'palette_surface')]
surfaces.colorspace_settings.name = 'Non-Color'
srgb = lambda c: c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
a, b = [], []
for _ in range(CELL):
    for m in plain:
        s = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs
        a += [*(srgb(c) for c in s['Base Color'].default_value[:3]), 1] * CELL
        b += [1, s['Roughness'].default_value, s['Metallic'].default_value, 1] * CELL
colours.pixels[:], surfaces.pixels[:] = a, b
for image, name in ((colours, 'palette'), (surfaces, 'palette_surface')):
    image.filepath_raw, image.file_format = f'{palette}/{name}.png', 'PNG'
    image.save()
one = bpy.data.materials.new('plain')
one.use_nodes = True
t = one.node_tree
shader = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
look, feel, split = t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeTexImage'), t.nodes.new('ShaderNodeSeparateColor')
look.image, feel.image = colours, surfaces
look.interpolation = feel.interpolation = 'Closest'
t.links.new(look.outputs[0], shader.inputs['Base Color'])
t.links.new(feel.outputs[0], split.inputs[0])
t.links.new(split.outputs[1], shader.inputs['Roughness'])
t.links.new(split.outputs[2], shader.inputs['Metallic'])

for o in [o for o in parts if o.type == 'MESH']:
    me, uv = o.data, o.data.uv_layers[0].data
    old = list(me.materials)
    kept = []
    where = []
    for m in old:
        target = one if m in plain else m
        if target not in kept:
            kept.append(target)
        where.append(kept.index(target))
    index = []
    for p in me.polygons:
        m = old[p.material_index]
        if m in plain:
            for i in p.loop_indices:
                uv[i].uv = ((plain.index(m) + 0.5) / len(plain), 0.5)
        index.append(where[p.material_index])
    me.materials.clear()
    for m in kept:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', index)
    me.update()

for o in [o for o in parts if o.type == 'MESH' and len(o.data.polygons) > 100 and not o.name.startswith(WHOLE)]:
    for suffix, ratio in LEVELS:
        c = o.copy()
        c.data = o.data.copy()
        c.name = o.name + suffix
        parts.link(c)
        c.parent = o
        c.matrix_parent_inverse = Matrix()
        c.matrix_basis = Matrix()
        d = c.modifiers.new('lighter', 'DECIMATE')
        d.ratio = ratio

bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_animations=False, export_cameras=False, export_lights=False, export_tangents=False)
