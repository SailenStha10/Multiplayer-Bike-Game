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
          906786371, 908861401, 1117943799, 910121099, 1029965549, 420797415, 906935471, 906985354, 12339740, 12314010,
          # Dharahara's foot, platform, stump and curved walls; the stands of the pavilion on Tundikhel.
          1413193271, 1414854505, 257438046, 1408802021, 1408802022, 194732121, 906091980, 194732123, 906091979, 194732122}
# Dharahara park, the three grounds of Tundikhel, the Shahid Gate's circle; and the walls round the stump.
# Boudha: the compound wall and the three terraces.
GROUNDS = {1363556903, 81148059, 81148060, 184884797, 193705373, 56688296, 56688295, 235084185, 421288398,
           # Swayambhu: the stupa's base, the two tower temples, the hilltop, the grounds, the stairways.
           201223707, 115376623, 255752871, 115379177, 256548640, 24707651, 925755319, 1437106374, 135461252,
           # Pashupatinath: temple and roofs, river, forest, precinct, bridges, shrine rows, compound.
           913170315, 1032558820, 1032559975, 1032559974, 751466758, 80913713, 125634570, 112664331, 37707651, 1032548353, 1032548354, 1032548355, 1032548356, 1032548357, 1032548358, 1032548359, 1032548360, 1032548361, 1032548362, 1032548363, 258616171, 258616175, 258616178, 258616183, 258616185, 258616192, 913170301, 913170302, 913170304, 913170305, 913170306, 913170307, 913170308, 913170309, 913170310, 913170311, 913170312, 913170313, 913170316, 913170317, 913217394, 913217411, 913217412, 913217415, 913217416, 913217414, 913217432, 913244097, 913244098, 913244101, 913244106, 913244107, 914378446, 914378466, 253760757, 112664353, 340959831, 1094633491, 1094633492, 1094633493, 1094633496, 1368994740, 1368994741}
WALLS = {258623758, 258623760, 258623761, 258623763, 258623764, 258623765, 258623766, 258623767, 258623768, 258623769,
         258623770, 258623771, 258623772, 258623773, 258623774, 258623775, 258623776, 258623777, 258623779, 258623780}


# Patan Durbar Square is mapped piece by piece: every building and part of one in this box, with the
# tags that give its shape. Shops round the edge stay with the game's street generator.
PATAN = (-3990, 1775, -3860, 1945)
PIECE_TAGS = ('building', 'building:part', 'building:levels', 'height', 'min_height', 'roof:shape', 'roof:height', 'building:colour', 'roof:colour')


def local(lat, lon):
    return [round((lon - LON) * EAST, 2), round(-(lat - LAT) * SOUTH, 2)]


def inside(p, margin=40):
    return AREA[0] - margin < p[0] < AREA[2] + margin and AREA[1] - margin < p[1] < AREA[3] + margin


class Cut(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.trees, self.new_road, self.square, self.shapes = [], [], [], {}
        self.grounds, self.walls, self.patan = {}, {}, []

    def node(self, n):
        if n.tags.get('natural') == 'tree':
            p = local(n.location.lat, n.location.lon)
            if inside(p, 0):
                self.trees.append(p)

    def way(self, w):
        if w.is_closed() and ('building' in w.tags or 'building:part' in w.tags) and w.tags.get('building') not in ('retail', 'commercial'):
            ring = [local(n.location.lat, n.location.lon) for n in w.nodes]
            x, z = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
            if PATAN[0] < x < PATAN[2] and PATAN[1] < z < PATAN[3]:
                self.patan.append({'id': w.id, 'ring': ring, 'tags': {k: w.tags[k] for k in PIECE_TAGS if k in w.tags}})
        if w.id in GROUNDS:
            self.grounds[str(w.id)] = [local(n.lat, n.lon) for n in w.nodes]
        if w.id in WALLS:
            self.walls[str(w.id)] = [local(n.lat, n.lon) for n in w.nodes]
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
    json.dump({'source': '© OpenStreetMap contributors (ODbL), Geofabrik Nepal extract', 'newRoad': cut.new_road, 'square': cut.square, 'shapes': dict(sorted(cut.shapes.items())), 'trees': sorted(cut.trees), 'grounds': dict(sorted(cut.grounds.items())), 'walls': [v for _, v in sorted(cut.walls.items())], 'patan': sorted(cut.patan, key=lambda i: i['id'])}, out, separators=(',', ':'))
assert len(cut.shapes) == len(SHAPES), f'missing outlines {SHAPES - {int(k) for k in cut.shapes}}'
assert len(cut.grounds) == len(GROUNDS), f'missing grounds {GROUNDS - {int(k) for k in cut.grounds}}'
print(len(cut.new_road), 'New Road ways,', len(cut.square), 'corners of the square,', len(cut.trees), 'trees')
