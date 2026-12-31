"""Cuts the outlines of Bhaktapur Durbar Square and Taumadhi out of OpenStreetMap (ODbL) and writes
scripts/blender/data/bhaktapur.json, which scripts/blender/bhaktapur.py builds from: metres from the
valley's middle, x east, z south. Run: python scripts/make-bhaktapur.py [saved Overpass answer]"""
import json, math, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
BOX = '27.6695,85.4255,27.6735,85.4310'
WAYS = {
    'palace': 1159393576, 'thanthu': 1159393578, 'thanthu_west': 1159393577,
    'rameshwar': 211080700, 'rameshwar_small': 211080701, 'badrinath': 211080702,
    'krishna': 197122572, 'kedarnath': 211080703, 'siddhi': 211082584, 'vatsala_brick': 211082585,
    'fasidega': 185750794, 'chyasilin': 495632745, 'bath': 1160157266, 'yaksheswor': 1159652820,
    'south_sattal': 1160027594, 'east_sattal': 1160157268, 'small_sattal': 1160157267, 'tadhunchen': 185746826,
    'square': 1192827651,
    'nyatapola': 85470341, 'bhairavnath': 185746728, 'cafe': 1160157277,
}
# Nyatapola, mapped piece by piece: plinth steps and the eaves of the five roofs, from the ground up.
STEPS = [85470341, 255174803, 255174799, 255174797, 255174801]
ROOFS = [421275856, 421275862, 421275840, 421275847, 421275855]
MUL_CHOWK = 18962138


def main():
    if len(sys.argv) > 1:
        found = json.load(open(sys.argv[1], encoding='utf8'))
    else:
        query = f'[out:json][timeout:60];(way["building"]({BOX});way["building:part"]({BOX});way({",".join(map(str, WAYS.values()))});relation({MUL_CHOWK}););out geom;'
        ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode(), {'User-Agent': 'generic-client/1.0'})
        found = json.load(urllib.request.urlopen(ask, timeout=90))
    items = {(e['type'], e['id']): e for e in found['elements']}

    def ring(points):
        out = [[round((p['lon'] - LON) * EAST, 2), round(-(p['lat'] - LAT) * SOUTH, 2)] for p in points]
        return out[:-1] if out[0] == out[-1] else out

    number = lambda way, key: float(items['way', way]['tags'][key])
    shapes = {name: ring(items['way', way]['geometry']) for name, way in WAYS.items()}
    chowk = items['relation', MUL_CHOWK]
    out = {
        'source': 'OpenStreetMap contributors, ODbL; ways and relations as numbered in scripts/make-bhaktapur.py',
        'shapes': shapes,
        'chowk': [ring(m['geometry']) for m in chowk['members']],
        'steps': [{'ring': ring(items['way', w]['geometry']), 'top': number(w, 'height')} for w in STEPS],
        'roofs': [{'ring': ring(items['way', w]['geometry']), 'eave': number(w, 'min_height'), 'top': number(w, 'height'), 'rise': number(w, 'roof:height')} for w in ROOFS],
    }
    with open(f'{ROOT}/scripts/blender/data/bhaktapur.json', 'w', newline='\n') as f:
        json.dump(out, f, separators=(',', ':'))
        f.write('\n')
    print(len(shapes), 'outlines,', len(out['chowk']), 'rings of the inner courts')


main()
