# Cuts the features round one area out of the Geofabrik Nepal extract (OpenStreetMap, ODbL) into a
# small committed file, so the Blender scripts rebuild without the 400 MB download.
#   uv run --with osmium python3 scripts/extract-osm.py <area>
import json, math, os, sys, urllib.request
import osmium

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
from common import AREAS, DATA, LAT, LON, EAST, SOUTH, tile_rect

PBF = 'data/raw/nepal-latest.osm.pbf'
URL = 'https://download.geofabrik.de/asia/nepal-latest.osm.pbf'
MARGIN = 40


def local(lat, lon):
    return [round((lon - LON) * EAST, 2), round(-(lat - LAT) * SOUTH, 2)]


class Cut(osmium.SimpleHandler):
    def __init__(self, rect):
        super().__init__()
        self.rect, self.buildings, self.trees = rect, [], []

    def inside(self, p):
        x0, z0, x1, z1 = self.rect
        return x0 - MARGIN < p[0] < x1 + MARGIN and z0 - MARGIN < p[1] < z1 + MARGIN

    def node(self, n):
        if n.tags.get('natural') == 'tree':
            p = local(n.location.lat, n.location.lon)
            if self.inside(p):
                self.trees.append(p)

    def way(self, w):
        if 'building' not in w.tags:
            return
        try:
            outline = [local(n.location.lat, n.location.lon) for n in w.nodes]
        except osmium.InvalidLocationError:
            return
        if len(outline) > 3 and any(self.inside(p) for p in outline):
            self.buildings.append({'id': w.id, 'tags': {k: v for k, v in dict(w.tags).items() if k in ('building', 'building:levels', 'name', 'name:en', 'amenity')}, 'outline': outline[:-1]})


area = sys.argv[1]
if not os.path.exists(PBF):
    os.makedirs('data/raw', exist_ok=True)
    print('downloading', URL)
    urllib.request.urlretrieve(URL, PBF)
cut = Cut(tile_rect(*AREAS[area]['tile']))
cut.apply_file(PBF, locations=True)
os.makedirs(DATA, exist_ok=True)
with open(f'{DATA}/{area}.json', 'w') as out:
    json.dump({'source': '© OpenStreetMap contributors (ODbL), Geofabrik Nepal extract', 'buildings': sorted(cut.buildings, key=lambda b: b['id']), 'trees': sorted(cut.trees)}, out, separators=(',', ':'))
print(area, len(cut.buildings), 'buildings', len(cut.trees), 'trees')
