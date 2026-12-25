# Runs inside Blender: one Rocketbox FBX plus its textures -> a textured, skinned GLB.
import bpy, sys, os

folder, out = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.join(folder, 'a.fbx'))

def image(name, size, data=False):
    path = os.path.join(folder, name)
    if not os.path.exists(path):
        return None
    img = bpy.data.images.load(path)
    img.scale(size, size)
    if data:
        img.colorspace_settings.name = 'Non-Color'
    return img

files = os.listdir(folder)
prefix = next(f for f in files if f.endswith('_body_color.tga')).split('_')[0]
for mat in bpy.data.materials:
    part = mat.name.split('_')[-1].split('.')[0]  # body, head or opacity
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    for n in list(nodes):
        if n.type not in ('BSDF_PRINCIPLED', 'OUTPUT_MATERIAL'):
            nodes.remove(n)
    shader.inputs['Roughness'].default_value = 0.62 if part == 'head' else 0.8
    shader.inputs['Metallic'].default_value = 0.0
    color = image(f'{prefix}_{part}_color.tga', 512 if part == 'opacity' else 1024)
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = color
    links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    if part == 'opacity':  # hair and lashes: cut out by the alpha channel
        links.new(tex.outputs['Alpha'], shader.inputs['Alpha'])
    normal = image(f'{prefix}_{part}_normal.tga', 1024, True)
    if normal:
        n = nodes.new('ShaderNodeTexImage')
        n.image = normal
        bump = nodes.new('ShaderNodeNormalMap')
        links.new(n.outputs['Color'], bump.inputs['Color'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_yup=True)
