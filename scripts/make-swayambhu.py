"""Cuts the outlines of Swayambhunath's hilltop out of OpenStreetMap (ODbL) and writes scripts/blender/data/swayambhu.json,
which scripts/blender/swayambhu.py builds from: metres from the valley's middle, x east, z south.
Run: python scripts/make-swayambhu.py [saved Overpass answer]"""
import json, math, os, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
BOX = '27.7125,85.2885,27.7172,85.2942'
WAYS = {
    'cube': 421790274, 'harati': 257581957, 'devdharma': 115376612, 'karmaraja': 115376616, 'museum': 255881416,
    'agam': 257590740, 'vasupura': 257590741, 'vayupura': 257747924, 'gyanmala': 257593927, 'shantipur': 257736697,
    'agnipura': 904938037, 'bhairav': 906619390, 'dipankar': 906619391, 'yogamvar': 904433284, 'avalokiteshvara': 1179998662,
    'avalokiteshvara2': 619948058, 'drukpa': 1179996912, 'karma': 1179996046, 'dorje': 1179993484, 'anantapur_stupa': 1179992315, 'small_chaitya': 1179997380,
    'market': 1179993856, 'manewheel': 908430314, 'manewheel2': 1180013656, 'buddha': 1180013332, 'shelter': 1180013244,
    'parapet': 115376896, 'parapet2': 115376897,
}
# The houses and shops of the hilltop, unnamed on the map.
HOUSES = [115376619, 115376620, 619948056, 619948057, 619948060, 619948061, 619948079, 619948081, 619948082, 619948083, 904424687, 904424688, 904424689, 904424690,
          904432981, 904432982, 904432983, 904433241, 904433286, 904433491, 904434122, 904434123, 904938035, 904938036, 906619392]
# The gilt shrines let into the dome, numbered on the map as the pilgrims' round goes.
NICHES = {'amitabha': 10959599249, 'amoghasiddhi': 10959612609, 'akshobhya': 10959612608, 'vairochana': 10959618751, 'ratnasambhava': 10959612610,
          'tara': 10959612612, 'saptalochani': 10959612613, 'mamaki': 10959587873, 'pandara': 10959612611, 'vajradhatvishvari': 10959618750}


def main():
    if len(sys.argv) > 1:
        found = json.load(open(sys.argv[1], encoding='utf8'))
    else:
        query = f'[out:json][timeout:80];(nwr({BOX}););out geom;'
        ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode(), {'User-Agent': 'generic-client/1.0'})
        found = json.load(urllib.request.urlopen(ask, timeout=100))
    items = {(e['type'], e['id']): e for e in found['elements']}
    at = lambda p: [round((p['lon'] - LON) * EAST, 2), round(-(p['lat'] - LAT) * SOUTH, 2)]

    def ring(way):
        out = [at(p) for p in items['way', way]['geometry']]
        return out[:-1] if out[0] == out[-1] else out

    out = {
        'source': 'OpenStreetMap contributors, ODbL; ways and nodes as numbered in scripts/make-swayambhu.py',
        'shapes': {name: ring(way) for name, way in WAYS.items()},
        'houses': [ring(way) for way in HOUSES],
        'niches': {name: at(items['node', node]) for name, node in NICHES.items()},
    }
    with open(f'{ROOT}/scripts/blender/data/swayambhu.json', 'w', newline='\n') as f:
        json.dump(out, f, separators=(',', ':'))
        f.write('\n')
    print(len(out['shapes']), 'outlines,', len(out['houses']), 'houses,', len(out['niches']), 'shrines of the dome')


main()
