"""Ground levelled by people (src/shared/pads.json): the terraces and Sundhara's sunken court set by hand, and every sizeable
pond on the map with a level bed. Run: python3 scripts/make-pools.py"""
import json, math, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, f'{ROOT}/scripts/blender')
from common import Map, inside, seg_distance

path = f'{ROOT}/src/shared/pads.json'
hand = [p for p in json.load(open(path)) if p['name'] in ('rani-pokhari', 'swayambhu', 'sundhara', 'rangasala', 'tu-ground', 'dreams', 'airport-forecourt', 'airport-domestic')]
world = Map()
world.pads = []
ponds = [[(a[i] / 10, a[i + 1] / 10) for i in range(1, len(a), 2)] for a in json.load(open(f'{ROOT}/public/world/valley/land.json'))['areas'] if a[0] == 5]

def simple(p, e):
    if len(p) < 3: return p
    k, d = max(((i, seg_distance(p[i], p[0], p[-1])) for i in range(1, len(p) - 1)), key=lambda t: t[1])
    return simple(p[:k + 1], e)[:-1] + simple(p[k:], e) if d > e else [p[0], p[-1]]

out = []
for ring in ponds:
    if ring[0] == ring[-1]: ring = ring[:-1]
    area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2
    cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    if area < 700 or any(inside((cx, cz), h['ring']) for h in hand): continue
    half = len(ring) // 2
    ring = simple(ring[:half + 1], 0.8)[:-1] + simple(ring[half:] + ring[:1], 0.8)[:-1]
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    if len(ring) < 3 or max(map(abs, xs)) > world.half_x - 60 or max(map(abs, zs)) > world.half_z - 60: continue
    # Not where a road runs across it: the map or our road widths are wrong there.
    if any(min(seg_distance(p, a, b) - w for p in ring) < 1.5 or inside(a, ring) for a, b, w in world.near((min(xs), min(zs), max(xs), max(zs)), 30)): continue
    heights = sorted(world.ground(*p) for p in ring)
    if heights[-1] - heights[0] > 9: continue
    # The levelling stops short of the nearest road, which keeps its own slope.
    clear = min([seg_distance(p, a, b) - w for a, b, w in world.near((min(xs), min(zs), max(xs), max(zs)), 80) for p in ring] + [80])
    out.append((area, {'name': 'pond', 'ring': [[round(x, 1), round(z, 1)] for x, z in ring], 'level': round(heights[len(heights) // 3], 1), 'blend': round(max(1.5, min(clear - 1, max(8, 5 * (heights[-1] - heights[0])))), 1), 'pool': 0.8}))
for h in hand:
    if h['name'] == 'rani-pokhari': h['pool'], h['water'] = 1.75, [[-4980.1, -1908.4], [-4818.7, -1904], [-4811, -2028.5], [-4976.7, -2032.7]]
out.sort(key=lambda t: -t[0])
pads = hand + [p for _, p in out]
open(path, 'w').write('[\n  ' + ',\n  '.join(json.dumps(p) for p in pads) + '\n]\n')
print(len(ponds), 'ponds on the map,', len(out), 'kept, from', round(out[0][0]), 'to', round(out[-1][0]), 'square metres;', os.path.getsize(path) // 1024, 'KB')
