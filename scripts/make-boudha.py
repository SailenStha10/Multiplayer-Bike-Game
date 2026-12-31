"""Cuts the outlines of Boudhanath and of the ring of houses facing it out of OpenStreetMap (ODbL) and
writes scripts/blender/data/boudha.json, which scripts/blender/boudha.py and boudha_ring.py build from:
metres from the valley's middle, x east, z south. Run: python scripts/make-boudha.py [saved Overpass answer]"""
import json, math, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
BOX = '27.7190,85.3590,27.7245,85.3655'
WAYS = {'wall': 56688296, 'one': 56688295, 'two': 235084185, 'three': 421288398, 'drum': 421288394, 'dome': 421288397, 'cube': 421288399, 'crown': 421288396}
GURU, BELL = 520755992, 3877763908  # Guru Lhakhang, and the great bell before it
SAKYA = 209530023
REACH = 88  # houses with a corner this near the middle: the ring itself and what stands right behind it


def main():
    if len(sys.argv) > 1:
        found = json.load(open(sys.argv[1], encoding='utf8'))
    else:
        query = f'[out:json][timeout:60];(way["building"]({BOX});way({",".join(map(str, WAYS.values()))});node({BELL}););out geom;'
        ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode(), {'User-Agent': 'generic-client/1.0'})
        found = json.load(urllib.request.urlopen(ask, timeout=90))
    items = {(e['type'], e['id']): e for e in found['elements']}
    place = lambda p: [round((p['lon'] - LON) * EAST, 2), round(-(p['lat'] - LAT) * SOUTH, 2)]

    def ring(way):
        out = [place(p) for p in items['way', way]['geometry']]
        return out[:-1] if out[0] == out[-1] else out

    shapes = {name: ring(way) for name, way in WAYS.items()}
    crown = shapes['crown']
    centre = [round(sum(p[k] for p in crown) / len(crown), 2) for k in (0, 1)]
    houses = {}
    for (kind, way), e in items.items():
        if kind != 'way' or 'building' not in e.get('tags', {}) or way in WAYS.values():
            continue
        r = ring(way)
        if way == SAKYA or min(math.dist(p, centre) for p in r) < REACH:
            houses[str(way)] = r
    out = {'source': 'OpenStreetMap contributors, ODbL; ways as numbered in scripts/make-boudha.py', 'centre': centre, 'bell': place(items['node', BELL]), 'shapes': shapes, 'houses': houses}
    with open(f'{ROOT}/scripts/blender/data/boudha.json', 'w', newline='\n') as f:
        json.dump(out, f, separators=(',', ':'))
        f.write('\n')
    print(centre, len(houses), 'houses')


main()
