# Runs inside Blender on the GameCharacter .blend: the young man in the brown wool jacket -> a skinned
# GLB with the same bone names as the other people (scripts/people.py), light enough for the browser.
import bpy, sys
import numpy as np
from mathutils import Vector

out = sys.argv[-1]
scene = next(s for s in bpy.data.scenes if 'Character_Rig' in s.objects)
bpy.context.window.scene = scene
rig = scene.objects['Character_Rig']
rig.hide_viewport = False
rig.hide_set(False)
rig.animation_data_clear()
for pb in rig.pose.bones:
    pb.matrix_basis.identity()

# How detailed each part is kept: the face and hair are looked at closely, shoes are not.
PICK = {'Body': 'Body', 'Eyes': 'Eyes', 'Hair': 'Hair_LOD1', 'InnerShirt': 'InnerShirt', 'Jacket': 'Jacket_LOD1', 'Trousers': 'Trousers_LOD2', 'Shoes': 'Shoes_LOD2'}
parts = {}
for name, source in PICK.items():
    o = bpy.data.objects[source].copy()
    o.data = o.data.copy()
    o.name = f'hero_{name}'
    scene.collection.objects.link(o)
    o.hide_viewport = o.hide_render = False
    o.hide_set(False)
    parts[name] = o
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o not in parts.values():
        bpy.data.objects.remove(o)

NAMES = {'Root': 'Bip01', 'Hips': 'Bip01 Pelvis', 'Spine': 'Bip01 Spine', 'Chest': 'Bip01 Spine1', 'UpperChest': 'Bip01 Spine2', 'Neck': 'Bip01 Neck', 'Head': 'Bip01 Head'}
for side, s in (('Left', 'L'), ('Right', 'R')):
    NAMES[f'{side}Eye'] = f'Bip01 {s}Eye'
    for a, b in (('Shoulder', 'Clavicle'), ('UpperArm', 'UpperArm'), ('LowerArm', 'Forearm'), ('Hand', 'Hand'), ('UpperLeg', 'Thigh'), ('LowerLeg', 'Calf'), ('Foot', 'Foot'), ('Toes', 'Toe0')):
        NAMES[side + a] = f'Bip01 {s} {b}'
    for n, finger in enumerate(('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
        for joint, end in (('Proximal', ''), ('Intermediate', '1'), ('Distal', '2')):
            NAMES[side + finger + joint] = f'Bip01 {s} Finger{n}{end}'
for bone in rig.data.bones:
    bone.name = NAMES[bone.name]
for o in parts.values():  # renaming a bone renames the groups of what it moves, unless it was only just copied
    for g in o.vertex_groups:
        g.name = NAMES.get(g.name, g.name)

# The game measures from hips level with the leg joints, and blinks by lowering a bone in each upper lid.
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
bones = rig.data.edit_bones
bones['Bip01 Pelvis'].head.z = bones['Bip01 L Thigh'].head.z
for s in 'LR':
    lid = bones.new(f'Bip01 {s}EyeBlinkTop')
    lid.head = bones[f'Bip01 {s}Eye'].head + Vector((0, -0.014, 0.006))
    lid.tail = lid.head + Vector((0, -0.01, 0))
    lid.parent = bones['Bip01 Head']
bpy.ops.object.mode_set(mode='OBJECT')
body = parts['Body']
eyes = {s: rig.data.bones[f'Bip01 {s}Eye'].head_local.copy() for s in 'LR'}
fade = lambda x: max(0.0, min(1.0, x)) ** 2 * (3 - 2 * max(0.0, min(1.0, x)))
for s, eye in eyes.items():
    group = body.vertex_groups.new(name=f'Bip01 {s}EyeBlinkTop')
    head = body.vertex_groups['Bip01 Head']
    for v in body.data.vertices:
        d = v.co - eye
        if abs(d.x) > 0.02 or d.y > -0.004 or d.z < 0.0015 or d.z > 0.017:
            continue
        w = fade((0.02 - abs(d.x)) / 0.009) * fade((0.017 - d.z) / 0.009) * fade((d.z - 0.0015) / 0.002)
        if w > 0.02:
            group.add([v.index], w, 'REPLACE')
            head.add([v.index], 1 - w, 'REPLACE')

# The jaw goes with the skull, never with the neck: otherwise the mouth moves whenever the head tips.
neck, head = body.vertex_groups['Bip01 Neck'], body.vertex_groups['Bip01 Head']
for v in body.data.vertices:
    w = {g.group: g.weight for g in v.groups}
    has = w.get(neck.index, 0)
    jaw = fade((-0.07 - v.co.y) / 0.03) * fade((v.co.z - 1.525) / 0.02)
    if has and jaw:
        neck.add([v.index], has * (1 - jaw), 'REPLACE')
        head.add([v.index], w.get(head.index, 0) + has * jaw, 'REPLACE')

# A collar belongs to the jacket, so that a change of clothes colours it too.
for o in (parts['Jacket'], parts['InnerShirt']):
    neck, chest = o.vertex_groups.get('Bip01 Neck'), o.vertex_groups['Bip01 Spine2']
    for v in o.data.vertices:
        w = {g.group: g.weight for g in v.groups}
        up = w.get(neck.index, 0) if neck else 0
        if up > 0.4:
            neck.add([v.index], 0.4, 'REPLACE')
            chest.add([v.index], w.get(chest.index, 0) + up - 0.4, 'REPLACE')

# ---- pictures ----
def pixels(name, size, data):
    img = bpy.data.images[name]
    img.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    img = img.copy()
    if img.size[0] != size:
        img.scale(size, size)
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(size, size, 4)

def picture(name, px, data):
    h, w = px.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    img.pixels.foreach_set(np.ascontiguousarray(px).ravel())
    img.pack()
    return img

# The clothes share one sheet: x, y and size of each, from the bottom left.
WIDE, TALL = 3072, 2048
SHEET = {'Jacket': (0, 0, 2048), 'Trousers': (2048, 0, 1024), 'InnerShirt': (2048, 1024, 512), 'Shoes': (2560, 1024, 512)}
def sheet(kind, data):
    px = np.zeros((TALL, WIDE, 4), dtype=np.float32)
    px[:] = (0.5, 0.5, 1, 1) if kind == 'Normal' else (1, 0.8, 0, 1) if kind == 'ORM' else (0.2, 0.2, 0.2, 1)
    for part, (x, y, size) in SHEET.items():
        px[y:y + size, x:x + size] = pixels(f'T_{part}_{kind}', size, data)
    px[..., 3] = 1
    return picture(f'hero_body_{kind}', px, data)

def material(name, color, orm, normal, cut=False, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(img):
        n = nodes.new('ShaderNodeTexImage')
        n.image = img
        return n
    t = tex(color)
    links.new(t.outputs['Color'], shader.inputs['Base Color'])
    if cut:
        links.new(t.outputs['Alpha'], shader.inputs['Alpha'])
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = 0
    if orm:
        split = nodes.new('ShaderNodeSeparateColor')
        links.new(tex(orm).outputs['Color'], split.inputs['Color'])
        links.new(split.outputs['Green'], shader.inputs['Roughness'])
        links.new(split.outputs['Blue'], shader.inputs['Metallic'])
    if normal:
        n = nodes.new('ShaderNodeNormalMap')
        links.new(tex(normal).outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Normal'], shader.inputs['Normal'])
    return m

skin = [picture(f'hero_head_{k}', pixels(f'T_Skin_{k}', s, k != 'BaseColor'), k != 'BaseColor') for k, s in (('BaseColor', 2048), ('ORM', 1024), ('Normal', 2048))]
cloth = [sheet(k, k != 'BaseColor') for k in ('BaseColor', 'ORM', 'Normal')]
eye = [picture(f'hero_eyes_{k}', pixels(f'T_Eyes_{k}', 512, k != 'BaseColor'), k != 'BaseColor') for k in ('BaseColor', 'ORM')]
hair = [picture(f'hero_hair_{k}', pixels(f'T_Hair_{k}', 1024, k != 'BaseColor'), k != 'BaseColor') for k in ('BaseColor', 'Normal')]
M = {
    'cloth': material('hero_body', *cloth), 'hands': material('hero_hands_body', *skin), 'head': material('hero_head', *skin),
    'eyes': material('hero_eyes', *eye, None, rough=0.2), 'hair': material('hero_opacity', hair[0], None, hair[1], cut=True, rough=0.85),
}

# Wool hardly shines, not even at its edges, where the stretch under a raised arm would show it.
next(n for n in M['cloth'].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value = 0.22

for part, (x, y, size) in SHEET.items():
    o = parts[part]
    layer = o.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, dtype=np.float32)
    layer.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2) * (size / WIDE, size / TALL) + (x / WIDE, y / TALL)
    layer.foreach_set('uv', uv.astype(np.float32).ravel())
    o.data.materials.clear()
    o.data.materials.append(M['cloth'])
for part, mats in {'Eyes': ['eyes'], 'Hair': ['hair'], 'Body': ['head', 'hands']}.items():
    parts[part].data.materials.clear()
    for k in mats:
        parts[part].data.materials.append(M[k])
for p in body.data.polygons:  # the hands go with the clothes, which first person keeps in view
    p.material_index = 0 if p.center.z > 1.3 else 1

for o in parts.values():
    uvs = o.data.uv_layers
    uvs.active.name = 'UVMap'
    for layer in [l for l in uvs if l.name != 'UVMap']:
        uvs.remove(layer)
bpy.ops.object.select_all(action='DESELECT')
for k in ('Jacket', 'Trousers', 'InnerShirt', 'Shoes'):
    parts[k].select_set(True)
bpy.context.view_layer.objects.active = parts['Jacket']
bpy.ops.object.join()
del parts['Trousers'], parts['InnerShirt'], parts['Shoes']

bpy.ops.object.select_all(action='DESELECT')
for o in (rig, *parts.values()):
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_influence_nb=4)
