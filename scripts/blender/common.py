# Shared by every Blender script: the one coordinate system, the map data and a mesh builder.
#
# Everything is worked out in the game's own axes: metres from the valley middle, x east, y up,
# z south, with y = 0 on the valley floor. Only when a mesh is made is it turned into Blender's
# (x east, y north, z up), which the glTF exporter turns back.
import base64, json, math, os, struct

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = f'{ROOT}/scripts/blender/data'
OUT = f'{ROOT}/public/models/valley'

# The same middle as scripts/build-valley.mjs.
LAT, LON = (27.62 + 27.76) / 2, (85.27 + 85.46) / 2
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540

TILE = 250
ORIGIN = (-9591, -7867)  # corner of tile 0, 0; chosen so New Road Gate sits inside one tile

# New Road Gate in local metres (the OpenStreetMap node).
GATE = ((85.313094 - LON) * EAST, -(27.703271 - LAT) * SOUTH)

AREAS = {
    'new-road-gate': {'tile': (17, 25)},
}


def tile_rect(i, j):
    x0, z0 = ORIGIN[0] + i * TILE, ORIGIN[1] + j * TILE
    return (x0, z0, x0 + TILE, z0 + TILE)


class Map:
    """The ground and the roads, read from the same file the game and the server read."""

    def __init__(self):
        v = json.load(open(f'{ROOT}/public/world/nepal.json'))['valley']
        g = v['ground']
        raw = base64.b64decode(g['data'])
        self.heights = struct.unpack(f'<{len(raw) // 2}h', raw)
        self.step, self.cols, self.rows = g['step'], g['cols'], g['rows']
        self.half_x, self.half_z = v['halfX'], v['halfZ']
        nodes = v['nodes']
        # (half width, points)
        self.roads = [(r[0] / 10, [(nodes[n * 2] / 10, nodes[n * 2 + 1] / 10) for n in r[6:]]) for r in v['roads']]

    def ground(self, x, z):
        u = max(0, min(self.cols - 1.001, (x + self.half_x) / self.step))
        w = max(0, min(self.rows - 1.001, (z + self.half_z) / self.step))
        i, j = int(u), int(w)
        a, b, k, h, c = u - i, w - j, j * self.cols + i, self.heights, self.cols
        return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + c] * (1 - a) + h[k + c + 1] * a) * b) / 10

    def near(self, rect, margin=30):
        x0, z0, x1, z1 = rect
        out = []
        for half, pts in self.roads:
            for a, b in zip(pts, pts[1:]):
                if max(a[0], b[0]) > x0 - margin and min(a[0], b[0]) < x1 + margin and max(a[1], b[1]) > z0 - margin and min(a[1], b[1]) < z1 + margin:
                    out.append((a, b, half))
        return out


def seg_distance(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)


def clearance(p, segments):
    """Metres from p to the nearest road edge; negative on the carriageway."""
    return min((seg_distance(p, a, b) - half for a, b, half in segments), default=99)


def inside(p, poly):
    odd = False
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            odd = not odd
    return odd


def chance(a, b=0, c=0):
    """A repeatable number from 0 to 1, so a rebuild gives the same town."""
    s = math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453
    return s - math.floor(s)


def linear(colour):
    """'#rrggbb' as linear light, which is how glTF keeps vertex colours."""
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(int(colour[1:3], 16)), f(int(colour[3:5], 16)), f(int(colour[5:7], 16)))


class Build:
    """Faces sorted by material. A material's name is all the game reads: it supplies the look."""

    def __init__(self):
        self.parts = {}

    def face(self, material, points, colour='#ffffff', uv=None, shade=None):
        """A flat face, corners anticlockwise seen from the front."""
        p = self.parts.setdefault(material, {'v': [], 'f': [], 'uv': [], 'c': []})
        n = len(p['v'])
        p['v'].extend(points)
        p['f'].append(tuple(range(n, n + len(points))))
        c = linear(colour)
        for i in range(len(points)):
            k = shade[i] if shade else 1
            p['c'].append((c[0] * k, c[1] * k, c[2] * k, 1))
            p['uv'].append(uv[i] if uv else (points[i][0] / 3, points[i][2] / 3))

    def box(self, material, centre, size, colour='#ffffff', yaw=0, skip=()):
        """A box by its middle. `yaw` turns it about the upright; `skip` names faces to leave off."""
        cx, cy, cz = centre
        w, h, d = size[0] / 2, size[1] / 2, size[2] / 2
        c, s = math.cos(yaw), math.sin(yaw)
        def at(x, y, z):
            return (cx + x * c + z * s, cy + y, cz - x * s + z * c)
        faces = {
            'front': [(-w, -h, d), (w, -h, d), (w, h, d), (-w, h, d)],
            'back': [(w, -h, -d), (-w, -h, -d), (-w, h, -d), (w, h, -d)],
            'right': [(w, -h, d), (w, -h, -d), (w, h, -d), (w, h, d)],
            'left': [(-w, -h, -d), (-w, -h, d), (-w, h, d), (-w, h, -d)],
            'top': [(-w, h, d), (w, h, d), (w, h, -d), (-w, h, -d)],
            'bottom': [(-w, -h, -d), (w, -h, -d), (w, -h, d), (-w, -h, d)],
        }
        for name, q in faces.items():
            if name in skip:
                continue
            u = math.dist(q[0], q[1]) / 2
            v = math.dist(q[1], q[2]) / 2
            self.face(material, [at(*p) for p in q], colour, uv=[(0, 0), (u, 0), (u, v), (0, v)])

    def tube(self, material, centre, r0, r1, height, sides=8, colour='#ffffff', cap=True):
        """An upright tapering post standing on `centre`."""
        cx, cy, cz = centre
        ring = lambda r, y: [(cx + r * math.cos(-k * math.tau / sides), cy + y, cz + r * math.sin(-k * math.tau / sides)) for k in range(sides)]
        low, high = ring(r0, 0), ring(r1, height)
        for k in range(sides):
            n = (k + 1) % sides
            self.face(material, [low[k], low[n], high[n], high[k]], colour)
        if cap:
            self.face(material, high, colour)

    def blob(self, material, centre, radius, colour, seed=0, squash=0.8):
        """A rough clump of leaves."""
        cx, cy, cz = centre
        t = (1 + 5 ** 0.5) / 2
        pts = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
        out = []
        for i, p in enumerate(pts):
            k = radius / math.hypot(*p) * (0.75 + 0.5 * chance(seed, i))
            out.append((cx + p[0] * k, cy + p[1] * k * squash, cz + p[2] * k))
        for f in [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]:
            self.face(material, [out[i] for i in f], colour, shade=[0.7 + 0.3 * max(0, (out[i][1] - cy) / radius + 0.5) for i in f])

    def triangles(self):
        return sum(len(f) - 2 for p in self.parts.values() for f in p['f'])

    def to_blender(self, name, collection):
        """One object per material, under an empty called `name`."""
        import bpy
        root = bpy.data.objects.new(name, None)
        collection.objects.link(root)
        for material, p in sorted(self.parts.items()):
            mesh = bpy.data.meshes.new(f'{name}_{material}')
            mesh.from_pydata([(x, -z, y) for x, y, z in p['v']], [], p['f'])
            colours = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            colours.data.foreach_set('color', [v for c in p['c'] for v in c])
            uvs = mesh.uv_layers.new(name='UVMap')
            # The exporter writes 1 - v; the game's textures want v as given here.
            uvs.data.foreach_set('uv', [round(v * 64) / 64 for u in p['uv'] for v in (u[0], 1 - u[1])])
            m = bpy.data.materials.get(material) or bpy.data.materials.new(material)
            m.use_nodes = True
            mesh.materials.append(m)
            obj = bpy.data.objects.new(f'{name}_{material}', mesh)
            obj.parent = root
            collection.objects.link(obj)
        return root


def export(path, builds):
    """Writes {node name: Build} to one .glb, in a scene of its own, and takes it away again (so
    the next file can use the same node names, and a live Blender is left as it was)."""
    import bpy
    scene = bpy.data.scenes.new('export')
    for name, build in builds.items():
        build.to_blender(name, scene.collection)
    previous = bpy.context.window.scene
    bpy.context.window.scene = scene
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_active_scene=True, export_yup=True,
                              export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True,
                              export_materials='EXPORT', export_normals=True, export_apply=False)
    bpy.context.window.scene = previous
    made = list(scene.collection.all_objects)
    meshes = [o.data for o in made if o.data]
    bpy.data.batch_remove(made + meshes)
    bpy.data.scenes.remove(scene)
