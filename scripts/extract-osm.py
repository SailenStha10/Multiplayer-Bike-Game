# Cuts what the Blender scripts need of the area built so far out of the Geofabrik Nepal extract
# (OpenStreetMap, ODbL) into a small committed file, so they rebuild without the 400 MB download.
#   uv run --with osmium python3 scripts/extract-osm.py
import json, os, sys, urllib.request
import osmium

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
from common import AREA, DATA, LAT, LON, EAST, SOUTH

PBF = 'data/raw/nepal-latest.osm.pbf'
URL = 'https://download.geofabrik.de/asia/nepal-latest.osm.pbf'
SQUARE = 21498033  # the relation "Basantapur Durbar Square"
# The monuments and palace wings, by their way or relation: their real outlines and angles.
SHAPES = {183562980, 1414600808, 1414593331, 169429518, 169429514, 169429525, 111984927, 185882281, 183558418, 183563646, 196261745,
          907080047, 2688997, 247501389, 1029965548, 1415152800, 907080042, 1374620542, 12339739, 910121098,
          906786371, 908861401, 1117943799, 910121099, 1029965549, 420797415, 906935471, 906985354, 12339740, 12314010}


def local(lat, lon):
    return [round((lon - LON) * EAST, 2), round(-(lat - LAT) * SOUTH, 2)]


def inside(p, margin=40):
    return AREA[0] - margin < p[0] < AREA[2] + margin and AREA[1] - margin < p[1] < AREA[3] + margin


class Cut(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.trees, self.new_road, self.square, self.shapes = [], [], [], {}

    def node(self, n):
        if n.tags.get('natural') == 'tree':
            p = local(n.location.lat, n.location.lon)
            if inside(p, 0):
                self.trees.append(p)

    def way(self, w):
        if 'highway' in w.tags and w.tags.get('name:en') == 'New Road':
            line = [local(n.location.lat, n.location.lon) for n in w.nodes]
            if any(inside(p) for p in line):
                self.new_road.append(line)

    def area(self, a):
        if a.orig_id() in SHAPES and 'building' in a.tags:
            ring = max(a.outer_rings(), key=len)
            self.shapes[str(a.orig_id())] = [local(n.lat, n.lon) for n in ring][:-1]
        if not a.from_way() and a.orig_id() == SQUARE:
            ring = max(a.outer_rings(), key=len)
            self.square = [local(n.lat, n.lon) for n in ring][:-1]


if not os.path.exists(PBF):
    os.makedirs('data/raw', exist_ok=True)
    print('downloading', URL)
    urllib.request.urlretrieve(URL, PBF)
cut = Cut()
cut.apply_file(PBF, locations=True)
os.makedirs(DATA, exist_ok=True)
with open(f'{DATA}/central.json', 'w') as out:
    json.dump({'source': '© OpenStreetMap contributors (ODbL), Geofabrik Nepal extract', 'newRoad': cut.new_road, 'square': cut.square, 'shapes': dict(sorted(cut.shapes.items())), 'trees': sorted(cut.trees)}, out, separators=(',', ':'))
assert len(cut.shapes) == len(SHAPES), f'missing outlines {SHAPES - {int(k) for k in cut.shapes}}'
print(len(cut.new_road), 'New Road ways,', len(cut.square), 'corners of the square,', len(cut.trees), 'trees')
