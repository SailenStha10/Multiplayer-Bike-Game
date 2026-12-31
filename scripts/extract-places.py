# Cuts the stadium, the army headquarters, Bhadrakali, Ratna Park, the fun park, the university cricket
# ground, Narayanhiti and the Garden of Dreams out of the OpenStreetMap extract, with everything
# mapped inside them. Writes scripts/blender/data/places.json.
#   uv run --with osmium python3 scripts/extract-places.py      (about 4 minutes)
import json, math, osmium
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
# Where to look, in metres from the valley's middle: x0, z0, x1, z1
SITES = {'stadium': (-5140, -760, -4720, -340), 'army': (-4900, -1330, -4380, -640), 'ratnapark': (-5080, -2010, -4780, -1660), 'funpark': (-4760, -1620, -4300, -1160),
         'cricket': (-7900, 900, -7000, 1800), 'narayanhiti': (-4860, -3260, -4180, -2420), 'dreams': (-5160, -2860, -4850, -2560)}
KEEP = {'name', 'name:en', 'name:ne', 'building', 'building:levels', 'height', 'min_height', 'amenity', 'barrier', 'highway', 'leisure', 'landuse', 'roof:shape', 'roof:colour', 'building:colour', 'width', 'sport', 'surface',
        'natural', 'tourism', 'historic', 'attraction', 'man_made', 'water', 'waterway', 'religion', 'military', 'access', 'layer', 'building:part', 'capacity', 'office', 'entrance'}
at = lambda lon, lat: [round((lon - LON) * EAST, 2), round(-(lat - LAT) * SOUTH, 2)]
tags = lambda t: {k: v for k, v in t.items() if k in KEEP}
sites = {k: [] for k in SITES}
def sort(o):
    p = o['p']
    x, z = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
    for name, (x0, z0, x1, z1) in SITES.items():
        if x0 < x < x1 and z0 < z < z1: sites[name].append(o)


class Cut(osmium.SimpleHandler):
    def node(self, n):
        if not (85.28 < n.location.lon < 85.33 and 27.67 < n.location.lat < 27.725): return
        t = tags({k.k: k.v for k in n.tags})
        if t: sort({'id': n.id, 'tags': t, 'p': [at(n.location.lon, n.location.lat)], 'kind': 'point'})

    def way(self, w):
        t = tags({k.k: k.v for k in w.tags})
        if not t: return
        try:
            a = w.nodes[0]
            if not (85.28 < a.lon < 85.33 and 27.67 < a.lat < 27.725): return
            p = [at(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(p) > 1: sort({'id': w.id, 'tags': t, 'p': p, 'kind': 'line'})

    def area(self, a):
        if a.from_way(): return
        t = tags({k.k: k.v for k in a.tags})
        if not t: return
        for r in a.outer_rings():
            p = [at(n.lon, n.lat) for n in r]
            if abs(p[0][0]) < 9400: sort({'id': a.orig_id(), 'tags': t, 'p': p, 'holes': [[at(n.lon, n.lat) for n in h] for h in a.inner_rings(r)], 'kind': 'area'})


Cut().apply_file('data/raw/nepal-latest.osm.pbf', locations=True)
json.dump(sites, open('scripts/blender/data/places.json', 'w'), ensure_ascii=False)
print({k: len(v) for k, v in sites.items()})
