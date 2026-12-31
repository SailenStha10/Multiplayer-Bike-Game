"""Cuts the outlines of Patan Durbar Square out of OpenStreetMap (ODbL) and writes
scripts/blender/data/patan.json, which scripts/blender/patan.py builds from: metres from the valley's
middle, x east, z south. Run: python scripts/make-patan.py [saved Overpass answer]"""
import json, math, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
BOX = '27.6715,85.3235,27.6745,85.3268'
WAYS = {
    # the row of temples, from the north
    'bhimsen': 326472980, 'viswanath': 329093159, 'viswanath_base': 328903213, 'krishna': 120443307, 'narayan': 326482604, 'narayan_yard': 328524662,
    'small_narayan': 326694899, 'harishankar': 120443315, 'bell': 199775523, 'chyasin': 326385650,
    'bhaidega': 330216628, 'fountain': 328904612, 'fountain_middle': 329640587,
    # the palace
    'degutale': 120443289, 'gap_north': 327942983, 'gap_south': 327942984, 'agam': 329628727, 'octagon': 328584977, 'taleju': 120443314,
    'mandap_north': 328706342, 'mandap_south': 328706352, 'pit': 328921958, 'pit_wall': 328923443, 'pit_floor': 328923444, 'pit_steps': 328922776,
    # houses round it
    'shops': 329625191, 'shops_south': 326387077, 'west_a': 329625189, 'west_b': 330213661, 'west_c': 329553398, 'west_d': 329553397,
    'north_west_a': 330205803, 'north_west_b': 438695067, 'bhimsen_neighbour': 329086852, 'hiti_house': 221926829,
}
CHOWKS = {'south': 4604134, 'museum': 1652064}  # Sundari and Mul Chowk; Mani Keshar Chowk
SQUARE = 4557971


def main():
    if len(sys.argv) > 1:
        found = json.load(open(sys.argv[1], encoding='utf8'))
    else:
        query = f'[out:json][timeout:90];(nwr({BOX}););out geom;'
        ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode(), {'User-Agent': 'generic-client/1.0'})
        found = json.load(urllib.request.urlopen(ask, timeout=120))
    items = {(e['type'], e['id']): e for e in found['elements']}

    def ring(points):
        out = [[round((p['lon'] - LON) * EAST, 2), round(-(p['lat'] - LAT) * SOUTH, 2)] for p in points]
        return out[:-1] if out[0] == out[-1] else out

    # An outer outline drawn in several ways is left in its pieces.
    parts = lambda n, role: [ring(m['geometry']) for m in items['relation', n]['members'] if m['role'] == role and 'geometry' in m]
    out = {
        'source': 'OpenStreetMap contributors, ODbL; ways and relations as numbered in scripts/make-patan.py',
        'shapes': {name: ring(items['way', way]['geometry']) for name, way in WAYS.items()},
        'chowks': {name: {'outer': parts(n, 'outer'), 'courts': parts(n, 'inner')} for name, n in CHOWKS.items()},
        'square': parts(SQUARE, 'outer'),
    }
    with open(f'{ROOT}/scripts/blender/data/patan.json', 'w', newline='\n') as f:
        json.dump(out, f, separators=(',', ':'))
        f.write('\n')
    print(len(out['shapes']), 'outlines')


main()
