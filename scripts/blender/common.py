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

# Everything built so far: the streets from New Road Gate to Basantapur.
TILES = [(17, 25), (16, 25), (15, 25), (15, 24)]
AREA = (-5841, -1867, -5091, -1367)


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
        self.pads = json.load(open(f'{ROOT}/src/shared/pads.json'))
        self.half_x, self.half_z = v['halfX'], v['halfZ']
        nodes = v['nodes']
        # (half width, points)
        self.roads = [(r[0] / 10, [(nodes[n * 2] / 10, nodes[n * 2 + 1] / 10) for n in r[6:]]) for r in v['roads']]

    def ground(self, x, z):
        u = max(0, min(self.cols - 1.001, (x + self.half_x) / self.step))
        w = max(0, min(self.rows - 1.001, (z + self.half_z) / self.step))
        i, j = int(u), int(w)
        a, b, k, h, c = u - i, w - j, j * self.cols + i, self.heights, self.cols
        y = ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + c] * (1 - a) + h[k + c + 1] * a) * b) / 10
        # Ground levelled by people, as in src/shared/valley.ts.
        for p in self.pads:
            if inside((x, z), p['ring']):
                return p['level']
        for p in self.pads:
            ring, blend = p['ring'], p['blend']
            if not (min(q[0] for q in ring) - blend < x < max(q[0] for q in ring) + blend and min(q[1] for q in ring) - blend < z < max(q[1] for q in ring) + blend):
                continue
            d = min(seg_distance((x, z), a, b) for a, b in zip(ring, ring[1:] + ring[:1]))
            w = 1 if inside((x, z), ring) else max(0, 1 - d / blend)
            y += (p['level'] - y) * w * w * (3 - 2 * w)
        return y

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
        if uv is None:
            # Textures lie on the face as it stands: walls are mapped along and up, floors from above.
            a, b, d = points[0], points[1], points[2]
            u, v = [b[i] - a[i] for i in range(3)], [d[i] - a[i] for i in range(3)]
            n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
            if abs(n[1]) >= max(abs(n[0]), abs(n[2])):
                uv = [(q[0] / 3, q[2] / 3) for q in points]
            else:
                along = 0 if abs(n[2]) > abs(n[0]) else 2
                uv = [(q[along] / 3, q[1] / 3) for q in points]
        for i in range(len(points)):
            k = shade[i] if shade else 1
            p['c'].append((c[0] * k, c[1] * k, c[2] * k, 1))
            p['uv'].append(uv[i])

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

    def subdivide(self, most=1.2):
        """Cuts large four-cornered faces up, so that baked shading has somewhere to sit."""
        for p in self.parts.values():
            old = dict(p)
            p.update(v=[], f=[], uv=[], c=[])
            for face in old['f']:
                q = [old['v'][i] for i in face]
                uv = [old['uv'][i] for i in face]
                col = [old['c'][i] for i in face]
                nu = nv = 1
                # Only broad faces: a thin timber gains nothing but triangles.
                if len(face) == 4 and min(math.dist(q[0], q[1]), math.dist(q[1], q[2])) > 0.45:
                    nu = max(1, min(24, math.ceil(max(math.dist(q[0], q[1]), math.dist(q[3], q[2])) / most)))
                    nv = max(1, min(24, math.ceil(max(math.dist(q[1], q[2]), math.dist(q[0], q[3])) / most)))
                if nu * nv == 1:
                    n = len(p['v'])
                    p['v'] += q
                    p['uv'] += uv
                    p['c'] += col
                    p['f'].append(tuple(range(n, n + len(q))))
                    continue
                def mix(values, u, v):
                    return tuple((values[0][k] * (1 - u) + values[1][k] * u) * (1 - v) + (values[3][k] * (1 - u) + values[2][k] * u) * v for k in range(len(values[0])))
                # Every face keeps corners of its own: colours and texture places go by corner.
                for j in range(nv):
                    for i in range(nu):
                        n = len(p['v'])
                        for u, v in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                            p['v'].append(mix(q, u / nu, v / nv))
                            p['uv'].append(mix(uv, u / nu, v / nv))
                            p['c'].append(mix(col, u / nu, v / nv))
                        p['f'].append((n, n + 1, n + 2, n + 3))

    def bake(self, ground, rays=14, reach=2.6, floor=0.42):
        """Soft shadow where things meet, worked out once and kept in the colours."""
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        verts, faces = [], []
        for p in self.parts.values():
            n = len(verts)
            verts += p['v']
            faces += [[n + i for i in f] for f in p['f']]
        tree = BVHTree.FromPolygons(verts, faces)
        # Directions spread evenly over the half of the sky a surface faces.
        dirs = []
        for k in range(rays):
            z, a = math.sqrt(1 - (k + 0.5) / rays), k * 2.39996
            r = math.sqrt(1 - z * z)
            dirs.append((r * math.cos(a), r * math.sin(a), z))
        seen = {}
        for p in self.parts.values():
            for face in p['f']:
                a, b, c = (Vector(p['v'][i]) for i in face[:3])
                normal = (b - a).cross(c - a)
                if normal.length < 1e-9:
                    continue
                normal.normalize()
                side = normal.orthogonal().normalized()
                other = normal.cross(side)
                centre = sum((Vector(p['v'][i]) for i in face), Vector()) / len(face)
                for i in face:
                    at = Vector(p['v'][i])
                    # Looked at from just inside the face, so that shared edges do not shade themselves.
                    at = at + (centre - at) * 0.06 + normal * 0.025
                    key = (round(at.x, 2), round(at.y, 2), round(at.z, 2), round(normal.x, 1), round(normal.y, 1), round(normal.z, 1))
                    light = seen.get(key)
                    if light is None:
                        lost = 0.0
                        for d in dirs:
                            way = side * d[0] + other * d[1] + normal * d[2]
                            hit = tree.ray_cast(at, way, reach)
                            if hit[0] is not None:
                                lost += 1 - hit[3] / reach * 0.6
                        light = floor + (1 - floor) * max(0.0, 1 - lost / rays)
                        # and a little darker close to the ground
                        up = at.y - ground(at.x, at.z)
                        light *= 0.78 + 0.22 * min(1.0, max(0.0, up) / 1.6)
                        seen[key] = light
                    col = p['c'][i]
                    p['c'][i] = (col[0] * light, col[1] * light, col[2] * light, 1)

    def soften(self, materials, most=50):
        """Shades faces that meet at less than `most` degrees as one round surface. Call it last."""
        least = math.cos(math.radians(most))
        for name in materials:
            p = self.parts.get(name)
            if not p:
                continue
            flat, corners = [], {}
            for k, f in enumerate(p['f']):
                q = [p['v'][i] for i in f]
                # Newell's way: right for faces of any number of corners.
                n = [sum((a[i] - c[i]) * (a[j] + c[j]) for a, c in zip(q, q[1:] + q[:1])) for i, j in ((1, 2), (2, 0), (0, 1))]
                size = math.sqrt(sum(v * v for v in n)) or 1
                flat.append(([v / size for v in n], size))
                for v in q:
                    corners.setdefault(tuple(round(c, 3) for c in v), []).append(k)
            p['n'] = []
            for (own, _), f in zip(flat, p['f']):
                for i in f:
                    near = [flat[k] for k in corners[tuple(round(c, 3) for c in p['v'][i])]]
                    total = [sum(n[a] * size for n, size in near if sum(u * v for u, v in zip(n, own)) > least) for a in range(3)]
                    length = math.sqrt(sum(v * v for v in total))
                    p['n'].append([v / length for v in total] if length > 1e-9 else own)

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
            if p.get('n'):  # made round by `soften`
                mesh.polygons.foreach_set('use_smooth', [True] * len(p['f']))
                mesh.normals_split_custom_set([(x, -z, y) for x, y, z in p['n']])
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
