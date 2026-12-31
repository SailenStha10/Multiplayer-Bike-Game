# Cuts what the hospitals, the campuses, Nepal Telecom, the bus parks and the footbridges over roads
# need from the OpenStreetMap extract. Writes campus.json, busparks.json and footbridges.json in
# scripts/blender/data/.
#   uv run --with osmium python3 scripts/extract-campus.py      (about 4 minutes)
import json, math, osmium
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
# Where to look, in metres from the valley's middle: x0, z0, x1, z1
SITES = {'teaching': (-3760, -5130, -3380, -4840), 'norvic': (-4600, -90, -4440, 100), 'grande': (-4090, -7060, -3730, -6850),
         'thapathali': (-4690, -640, -4440, -390), 'pulchowk': (-4720, 640, -3990, 1130),
         'padmakanya': (-4470, -1960, -4220, -1700), 'telecom': (-5330, -1330, -5030, -1020), 'telecomhq': (-4720, -1030, -4520, -850)}
# Bus parks: the mapped yard is found by its number, with everything standing inside it.
YARDS = {58754707: 'gongabu', 163341071: 'sundhara', 120443290: 'lagankhel', 146296503: 'bagbazar', 163344609: 'tinkune', 184468548: 'trolley', 179095626: 'bhaktapur',
         177085417: 'greenline', 190889373: 'chabahil', 179097716: 'balkumari', 262875290: 'jorpati', 323659373: 'kirtipur', 342110011: 'swayambhu'}
ROADS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'service'}
KEEP = {'name', 'name:en', 'building', 'building:levels', 'height', 'amenity', 'operator', 'barrier', 'highway', 'leisure', 'landuse', 'roof:shape', 'width', 'layer', 'covered'}
at = lambda lon, lat: [round((lon - LON) * EAST, 2), round(-(lat - LAT) * SOUTH, 2)]
tags = lambda t: {k: v for k, v in t if k in KEEP}
sites = {k: [] for k in SITES}
yards, stands, lanes = {}, [], []
bridges, steps, roads, rivers = [], [], [], []


class Cut(osmium.SimpleHandler):
    def way(self, w):
        t = dict((k.k, k.v) for k in w.tags)
        way = t.get('highway')
        if not (way or 'waterway' in t or 'barrier' in t):
            return
        try:
            p = [at(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError:
            return
        if len(p) < 2 or abs(p[0][0]) > 9400 or abs(p[0][1]) > 7800:
            return
        o = {'id': w.id, 'tags': tags(t.items()), 'p': p, 'nodes': [n.ref for n in w.nodes]}
        if 'waterway' in t:
            rivers.append(p)
        elif way == 'steps':
            steps.append(o)
        elif way in ('footway', 'path', 'pedestrian') and t.get('bridge', 'no') != 'no':
            bridges.append(o)
        elif way in ROADS:
            roads.append(o)
            if way == 'service':
                lanes.append(o)
        if t.get('barrier') in ('wall', 'fence') or way in ROADS | {'footway', 'path'}:
            self.sort(o, 'line')

    def area(self, a):
        t = dict((k.k, k.v) for k in a.tags)
        if not ({'building', 'amenity', 'leisure', 'landuse'} & t.keys()):
            return
        for ring in a.outer_rings():
            p = [at(n.lon, n.lat) for n in ring]
            if abs(p[0][0]) < 9400 and abs(p[0][1]) < 7800:
                self.sort({'id': a.orig_id(), 'tags': tags(t.items()), 'p': p, 'holes': [[at(n.lon, n.lat) for n in h] for h in a.inner_rings(ring)]}, 'area')
            break

    def sort(self, o, kind):
        if kind == 'area' and o['id'] in YARDS:
            yards[YARDS[o['id']]] = o
        elif kind == 'area' and ('building' in o['tags'] or o['tags'].get('leisure') or o['tags'].get('landuse') == 'grass'):
            stands.append(o)
        x, z = sum(q[0] for q in o['p']) / len(o['p']), sum(q[1] for q in o['p']) / len(o['p'])
        for name, (x0, z0, x1, z1) in SITES.items():
            if x0 < x < x1 and z0 < z < z1:
                sites[name].append({k: v for k, v in o.items() if k != 'nodes'} | {'kind': kind})


def crosses(p, q):
    side = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return any(side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0 for a, b in zip(p, p[1:]) for c, d in zip(q, q[1:]))


Cut().apply_file('data/raw/nepal-latest.osm.pbf', locations=True)
out = []
for b in bridges:
    over = sorted({r['tags']['highway'] for r in roads if crosses(b['p'], r['p'])})
    if not over or any(crosses(b['p'], r) for r in rivers):
        continue
    ends = set(b['nodes'])
    out.append({'id': b['id'], 'tags': b['tags'], 'p': b['p'], 'over': over, 'steps': [s['p'] for s in steps if ends & set(s['nodes'])]})
json.dump(sites, open('scripts/blender/data/campus.json', 'w'), ensure_ascii=False)
def inside(p, ring):
    odd = False
    for a, b in zip(ring, ring[1:]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
            odd = not odd
    return odd


mid = lambda p: [sum(q[i] for q in p) / len(p) for i in (0, 1)]
json.dump({k: {'ring': y['p'], 'name': y['tags'].get('name:en') or y['tags'].get('name'), 'within': [{'id': s['id'], 'tags': s['tags'], 'p': s['p']} for s in stands if inside(mid(s['p']), y['p'])],
               'lanes': [s['p'] for s in lanes if any(inside(q, y['p']) for q in s['p'])]} for k, y in yards.items()}, open('scripts/blender/data/busparks.json', 'w'), ensure_ascii=False)
json.dump(out, open('scripts/blender/data/footbridges.json', 'w'), ensure_ascii=False)
print({k: len(v) for k, v in sites.items()}, len(out), list(yards))
