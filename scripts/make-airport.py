"""Cuts what the airport (scripts/blender/airport.py, airfield.py, airgate.py) needs beyond civic.json out of
OpenStreetMap (ODbL) into scripts/blender/data/airport.json. One request, or a saved answer:
    python scripts/make-airport.py [saved-overpass-answer.json]
The aircraft's stands and ways (stands.json) are kept as they are when no new file is given:
    python scripts/make-airport.py saved.json stands.json
"""
import json, math, sys, urllib.parse, urllib.request

OUT = 'scripts/blender/data/airport.json'
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540
QUERY = '[out:json][timeout:90][bbox:27.678,85.344,27.713,85.368];(way[building];way[aeroway];way[barrier];way[amenity];way[landuse];way[natural];way[man_made];way[highway];);out geom;'

NAMED = {
    # the gate's two mapped roofs
    'gateSouth': 914566155, 'gateNorth': 914566156,
    # forecourt: car parks, the covered walk round the pick-up loop, its shelter, the wall along the drop-off road
    'carPark': 191526947, 'carParkWest': 746540342, 'loopRoof': 1032574600, 'loopLink': 1032574599, 'forecourtWall': 1034705191, 'loopGrass': 1034704795, 'loopGarden': 1030048369,
    'parkHall': 913358212, 'parkHallNorth': 913358211, 'parkShed': 1557723856, 'parkBooth': 1034702536,
    'domesticPark': 185408473, 'domesticShelter': 913358198,
    'apronMilitary': 220704670, 'westWall': 1396548396, 'perimeter': 118505122,
}
GREENS = [1030048357, 1030048358, 1030048359, 1030048360, 1030048363, 1030048364, 1030048365, 1030048366, 1033767247, 1035929646]
TANKS = [185411064, 185411065, 185411066, 185411176, 185411177, 185411178]
# Cargo, customs and workshops behind the offices, then the sheds beside the domestic car park and the hangars.
MINORS = [211751507, 211751522, 211751530, 211751540, 271402240, 913358187, 913377408, 913377409, 913377410, 913377413, 913377414, 913377415, 913377418, 913377419, 913377421, 1034082683, 1127433790, 1127433791, 1555354172,
          207258297, 207258302, 207258303, 207258308, 207258310, 913358189, 913358194, 909296366, 909296367, 909296368, 909296369, 909296370, 909296371, 909296372, 909296373, 909296377, 909296378, 909296379, 909296380, 1555354173, 1555354174, 1555354175,
          1032574597, 1032574598]


def main():
    if len(sys.argv) > 1:
        found = json.load(open(sys.argv[1], encoding='utf8'))
    else:
        found = json.load(urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': QUERY}).encode(), {'User-Agent': 'generic-client/1.0'}), timeout=120))
    ways = {e['id']: e for e in found['elements'] if e['type'] == 'way'}
    local = lambda i: [[round((p['lon'] - LON) * EAST, 2), round(-(p['lat'] - LAT) * SOUTH, 2)] for p in ways[i]['geometry']]
    try:
        old = json.load(open(OUT, encoding='utf8'))
    except OSError:
        old = {}
    out = {'source': '© OpenStreetMap contributors (ODbL)', **{k: local(i) for k, i in NAMED.items()},
           'greens': [local(i) for i in GREENS], 'tanks': [local(i) for i in TANKS], 'minors': {str(i): local(i) for i in MINORS}}
    out['stands'] = json.load(open(sys.argv[2], encoding='utf8')) if len(sys.argv) > 2 else old.get('stands', {})
    if len(sys.argv) > 2:
        out['stands'] = {k: out['stands'][k] for k in ('stands', 'helipads', 'pave', 'serviceRoads')}
    json.dump(out, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print({k: len(v) for k, v in out.items()})


main()
