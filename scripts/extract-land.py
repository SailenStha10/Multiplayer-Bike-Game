# How the ground of the valley is used, cut out of the Geofabrik Nepal extract (OpenStreetMap, ODbL):
# parks, grass, woods, fields, pitches, ponds, garden walls, single trees, zebra crossings, bus stops
# and traffic signals. Written to public/world/valley/land.json, which only the browser reads, and the
# rivers' courses to `valley.water` in public/world/nepal.json, which shape the land for everyone.
#   uv run --with osmium python3 scripts/extract-land.py
import json, os, sys
import osmium

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
from common import LAT, LON, EAST, SOUTH

PBF = 'data/raw/nepal-latest.osm.pbf'
WORLD = 'public/world/nepal.json'
world = json.load(open(WORLD))
HALF_X, HALF_Z = world['valley']['halfX'], world['valley']['halfZ']

# 0 park, 1 grass, 2 wood, 3 field, 4 pitch, 5 pond, 6 parking, 7 riverside, 8 school or hospital grounds
USE = {('leisure', 'park'): 0, ('leisure', 'garden'): 0, ('leisure', 'playground'): 0, ('landuse', 'recreation_ground'): 0,
       ('landuse', 'grass'): 1, ('natural', 'grassland'): 1, ('landuse', 'meadow'): 1, ('landuse', 'village_green'): 1, ('leisure', 'common'): 1, ('leisure', 'golf_course'): 1,
       ('landuse', 'forest'): 2, ('natural', 'wood'): 2, ('natural', 'scrub'): 2, ('landuse', 'plant_nursery'): 2,
       ('landuse', 'farmland'): 3, ('landuse', 'orchard'): 3, ('landuse', 'farmyard'): 3, ('landuse', 'greenhouse_horticulture'): 3,
       ('leisure', 'pitch'): 4, ('leisure', 'stadium'): 4,
       ('amenity', 'parking'): 6, ('natural', 'sand'): 7, ('natural', 'shingle'): 7,
       ('amenity', 'school'): 8, ('amenity', 'college'): 8, ('amenity', 'university'): 8, ('amenity', 'hospital'): 8, ('landuse', 'military'): 8}
# Half the width of the water in the dry season, metres: by eye from maps, not surveyed.
WIDTH = {'bagmati': 11, 'manohara': 9, 'bishnumati': 7, 'vishnumati': 7, 'hanumante': 5, 'dhobi': 5, 'rudramati': 5, 'nakkhu': 5, 'balkhu': 4.5}


def local(n):
    return (n.lon - LON) * EAST, -(n.lat - LAT) * SOUTH


def simplify(points, slack):
    if len(points) < 3:
        return points
    (ax, az), (bx, bz) = points[0], points[-1]
    dx, dz = bx - ax, bz - az
    span = dx * dx + dz * dz or 1
    far, at = slack, 0
    for i, (x, z) in enumerate(points[1:-1], 1):
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / span))
        d = ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2) ** 0.5
        if d > far:
            far, at = d, i
    return simplify(points[:at + 1], slack)[:-1] + simplify(points[at:], slack) if at else [points[0], points[-1]]


def ring(points, slack=1.2):
    """A closed outline, simplified in two halves so that it keeps its shape."""
    half = len(points) // 2
    return simplify(points[:half + 1], slack)[:-1] + simplify(points[half:], slack)[:-1]


dm = lambda points: [round(v * 10) for p in points for v in p]
inside = lambda p, m=0: abs(p[0]) < HALF_X - m and abs(p[1]) < HALF_Z - m


class Cut(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.areas, self.lines, self.trees, self.zebras, self.stops, self.signals, self.water = [], [], [], [], [], [], []

    def node(self, n):
        t = n.tags
        if not n.location.valid() or not len(t):
            return
        p = local(n.location)
        if not inside(p, 60):
            return
        if t.get('natural') == 'tree':
            self.trees.append(p)
        elif t.get('highway') == 'crossing':
            self.zebras.append(p)
        elif t.get('highway') == 'bus_stop' or t.get('public_transport') == 'platform':
            self.stops.append(p)
        elif t.get('highway') == 'traffic_signals':
            self.signals.append(p)

    def way(self, w):
        t = w.tags
        course, wall = t.get('waterway') == 'river', t.get('barrier') in ('wall', 'fence', 'hedge', 'retaining_wall')
        if not (course or wall or t.get('natural') == 'tree_row'):
            return
        points = [local(n.location) for n in w.nodes if n.location.valid()]
        if len(points) < 2 or not any(inside(p) for p in points):
            return
        if course:
            name = f"{t.get('name:en', '')} {t.get('name', '')}".lower()
            half = next((v for k, v in WIDTH.items() if k in name), 3)
            if t.get('tunnel') in ('yes', 'culvert'):
                return
            self.water.append((w.id, half, [n.ref for n in w.nodes], [p for p in points]))
        elif wall:
            self.lines.append([{'hedge': 1, 'fence': 2}.get(t.get('barrier'), 0), *dm(simplify([p for p in points if inside(p)], 0.8))])
        else:
            self.lines.append([3, *dm(simplify([p for p in points if inside(p)], 0.8))])

    def area(self, a):
        kind = next((v for (k, tag), v in USE.items() if a.tags.get(k) == tag), None)
        if a.tags.get('natural') == 'water' and a.tags.get('water') not in ('river', 'stream', 'canal'):
            kind = 5
        if kind is None or 'building' in a.tags:
            return
        for outer in a.outer_rings():
            points = [local(n) for n in outer]
            if not all(inside(p, 5) for p in points):
                continue
            kept = ring(points)
            if len(kept) < 3:
                continue
            size = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(kept, kept[1:] + kept[:1]))) / 2
            if size > 40:
                self.areas.append((size, [kind, *dm(kept)]))


cut = Cut()
cut.apply_file(PBF, locations=True)

# Ways of one river joined end to end, always running downstream, so that the water can fall all the way.
pieces = {w[0]: w for w in cut.water}
joined = True
while joined:
    joined = False
    starts = {}
    for w in pieces.values():
        starts.setdefault(w[2][0], []).append(w)
    for w in sorted(pieces.values()):
        after = [o for o in starts.get(w[2][-1], []) if o[0] != w[0] and o[1] == w[1]]
        if len(after) == 1:
            o = after[0]
            del pieces[o[0]]
            pieces[w[0]] = (w[0], w[1], w[2] + o[2][1:], w[3] + o[3][1:])
            joined = True
            break
rivers = []
for _, half, _, points in sorted(pieces.values()):
    run = []
    for p in points + [(1e9, 1e9)]:
        if inside(p):
            run.append(p)
            continue
        if len(run) > 1 and sum(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5 for a, b in zip(run, run[1:])) > 60:
            rivers.append([round(half * 10), *dm(simplify(run, 2))])
        run = []
# The biggest rivers first: a stream's water ends level with the river it joins.
rivers.sort(key=lambda r: (-r[0], -len(r)))
world['valley']['water'] = rivers
json.dump(world, open(WORLD, 'w'), separators=(',', ':'), ensure_ascii=False)

land = {'source': '© OpenStreetMap contributors (ODbL), Geofabrik Nepal extract',
        # Large ones first: a pitch in a park is drawn over it.
        'areas': [a for _, a in sorted(cut.areas, key=lambda a: -a[0])],
        'lines': [l for l in cut.lines if len(l) > 4], 'trees': dm(cut.trees), 'zebras': dm(cut.zebras), 'stops': dm(cut.stops), 'signals': dm(cut.signals)}
json.dump(land, open('public/world/valley/land.json', 'w'), separators=(',', ':'))
kinds = {}
for _, a in cut.areas:
    kinds[a[0]] = kinds.get(a[0], 0) + 1
print('rivers', len(rivers), sum(len(r) // 2 for r in rivers), 'areas', kinds, 'lines', len(land['lines']), 'trees', len(cut.trees), 'zebras', len(cut.zebras), 'stops', len(cut.stops))
