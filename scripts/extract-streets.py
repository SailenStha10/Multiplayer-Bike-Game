# What the map says about the state of the valley's roads, cut out of the Geofabrik Nepal extract
# (OpenStreetMap, ODbL): stretches with a bad surface, and the junctions people know by name.
# Written to public/world/valley/streets.json, which only the browser reads.
#   uv run --with osmium python3 scripts/extract-streets.py      (about two minutes)
import json, os, sys
import osmium

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
from common import LAT, LON, EAST, SOUTH

PBF = 'data/raw/nepal-latest.osm.pbf'
world = json.load(open('public/world/nepal.json'))
HX, HZ = world['valley']['halfX'], world['valley']['halfZ']
# 1 uneven, 2 rough, 3 very rough
SMOOTH = {'bad': 1, 'very_bad': 2, 'horrible': 3, 'very_horrible': 3, 'impassable': 3}
FINE = ('excellent', 'good', 'intermediate')
SURFACE = {'unpaved': 2, 'dirt': 2, 'ground': 2, 'earth': 2, 'mud': 3, 'gravel': 2, 'fine_gravel': 1, 'compacted': 1, 'pebblestone': 2,
           'rock': 3, 'sand': 2, 'cobblestone': 1, 'unhewn_cobblestone': 2, 'partially_paved': 2}
# Reported as broken up by the Himalayan Times and the Kathmandu Post (CREDITS.md); the map does not grade them.
REPORTED = ('sankhu', 'kapan', 'sundarijal')
KNOWN = ('maitighar', 'sundhara', 'thapathali', 'kalimati', 'kalanki', 'sorhakhutte', 'sorakhutte', 'naxal', 'baneshwor', 'baneshwar', 'koteshwor', 'koteshwar',
         'tinkune', 'putalisadak', 'putali sadak', 'maharajgunj', 'tripureshwor', 'tripureshwar', 'chabahil', 'gaushala', 'balaju', 'satdobato', 'gwarko',
         'keshar', 'narayan gopal', 'jawalakhel', 'kupondole', 'kupandol', 'baluwatar', 'shankhamul', 'bhotahiti', 'durbar marg', 'durbarmarg', 'jamal',
         'ratna park', 'pulchowk', 'lagankhel', 'ekantakuna', 'balkhu', 'jorpati', 'thamel', 'kirtipur')
ROADS = ('primary', 'secondary', 'tertiary', 'trunk', 'unclassified', 'residential', 'living_street', 'service', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link', 'track')

local = lambda n: ((n.lon - LON) * EAST, -(n.lat - LAT) * SOUTH)
inside = lambda p: abs(p[0]) < HX and abs(p[1]) < HZ
rough, names, seen = [], {}, {}


class Cut(osmium.SimpleHandler):
    def node(self, n):
        t = n.tags
        if 'name' not in t and 'name:en' not in t:
            return
        name = (t.get('name:en') or t.get('name')).lower()
        if any(k in name for k in KNOWN) and (t.get('place') or t.get('highway') or t.get('junction')) and n.location.valid() and inside(local(n.location)):
            names.setdefault(name, []).append([round(v) for v in local(n.location)] + [t.get('place') or t.get('highway') or 'junction'])

    def way(self, w):
        t = w.tags
        if t.get('highway') not in ROADS:
            return
        smooth, surface, name = t.get('smoothness'), t.get('surface'), f"{t.get('name:en', '')} {t.get('name', '')}".lower()
        level = SMOOTH.get(smooth, 0) or (0 if smooth in FINE else SURFACE.get(surface, 0))
        if not level and smooth not in FINE and any(k in name for k in REPORTED):
            level = 1
            seen[name.strip()] = seen.get(name.strip(), 0) + 1
        if not level:
            return
        p = [local(n.location) for n in w.nodes if n.location.valid()]
        if len(p) > 1 and all(inside(q) for q in p):
            rough.append([level, *[round(v * 10) for q in p for v in q]])


Cut().apply_file(PBF, locations=True)
json.dump({'source': '© OpenStreetMap contributors (ODbL), Geofabrik Nepal extract', 'rough': rough}, open('public/world/valley/streets.json', 'w'), separators=(',', ':'))
print('rough', len(rough), {k: sum(r[0] == k for r in rough) for k in (1, 2, 3)}, seen)
for k in sorted(names):
    print(k, names[k][:4])
