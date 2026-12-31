"""The valley's real petrol pumps, cut from OpenStreetMap: scripts/blender/data/fuel.json.
uv run --with osmium python3 scripts/extract-fuel.py   (about 2 minutes)"""
import json, math
import osmium

SRC = 'data/raw/nepal-latest.osm.pbf'
LAT, LON = 27.69, 85.365
SOUTH = 6371000 * math.pi / 180
EAST = SOUTH * math.cos(math.radians(LAT))
near = lambda lat, lon: 27.55 < lat < 27.83 and 85.18 < lon < 85.56
xz = lambda lat, lon: [round((lon - LON) * EAST, 1), round(-(lat - LAT) * SOUTH, 1)]
KEEP = ('name', 'name:en', 'name:ne', 'brand', 'operator')

fuel = lambda ents: osmium.FileProcessor(SRC, ents).with_filter(osmium.filter.TagFilter(('amenity', 'fuel')))
out, ways = [], []
for n in fuel(osmium.osm.NODE):
    if near(n.location.lat, n.location.lon):
        out.append({'id': n.id, 'tags': {k: n.tags[k] for k in KEEP if k in n.tags}, 'p': [xz(n.location.lat, n.location.lon)]})
for w in fuel(osmium.osm.WAY):
    ways.append((w.id, {k: w.tags[k] for k in KEEP if k in w.tags}, [r.ref for r in w.nodes]))
want = {r for w in ways for r in w[2]}
at = {}
for n in osmium.FileProcessor(SRC, osmium.osm.NODE).with_filter(osmium.filter.IdFilter(want)):
    at[n.id] = (n.location.lat, n.location.lon)
for i, tags, refs in ways:
    p = [at[r] for r in refs if r in at]
    if p and near(*p[0]):
        out.append({'id': i, 'tags': tags, 'p': [xz(*q) for q in p]})
out.sort(key=lambda f: f['id'])
json.dump(out, open('scripts/blender/data/fuel.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'pumps,', sum(len(f['p']) > 1 for f in out), 'with an outline,', sum('name' in f['tags'] for f in out), 'named')
