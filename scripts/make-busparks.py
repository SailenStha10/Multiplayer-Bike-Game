"""The valley's bus parks: where buses, micro-buses, ticket counters, waiting sheds and boards stand.
Writes src/world/valley/busparks.json, which busparks.ts draws. Run: python3 scripts/make-busparks.py

Yards, and what is built in them, are OpenStreetMap (ODbL), cut out by scripts/extract-campus.py.
ESTIMATED, because no map or plan shows them: every bay, counter, shed, lamp and board. Nothing is set
on a road, on a house or across the way in."""
import json, math, os, sys
from multiprocessing import Pool
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, f'{ROOT}/scripts/blender')
from common import Map, inside, seg_distance
WORLD = Map()
V = json.load(open(f'{ROOT}/public/world/nepal.json', encoding='utf8'))['valley']
HX, HZ, FILE = V['halfX'], V['halfZ'], V['file']
YARDS = json.load(open(f'{ROOT}/scripts/blender/data/busparks.json'))
# name on the boards; how it is filled: share of bays taken, share of those that are micro-buses,
# counters, sheds; `hall`: mapped buildings drawn as the terminal; `roofs`: mapped roofs drawn as sheds
PARKS = {
  'gongabu': dict(np='नयाँ बसपार्क, गोंगबु', en='NEW BUS PARK, GONGABU', full=0.38, micro=0.34, counters=5, sheds=3, gate=(-5610.9, -4972, math.pi, 9.8), hall=[297888856, 208543842], roofs=[1373633503, 1373633504, 1373633505], most=430),
  'sundhara': dict(np='सुनधारा माइक्रोबस पार्क', en='SUNDHARA MICRO BUS PARK', full=0.86, micro=0.92, counters=0, sheds=4, strip=True, most=30),
  'lagankhel': dict(np='लगनखेल बसपार्क', en='LAGANKHEL BUS PARK', full=0.8, micro=0.5, counters=2, sheds=2, gate=(-4157.5, 2507.4, -1.855, 6.6), most=46),
  'bagbazar': dict(np='भक्तपुर बसपार्क, बागबजार', en='BHAKTAPUR BUS PARK, BAGBAZAR', full=0.9, micro=0.3, counters=1, sheds=1, most=14),
  'tinkune': dict(np='तीनकुने बस स्टेसन', en='TINKUNE BUS STATION', full=0.8, micro=0.6, counters=1, sheds=2, most=16),
  'greenline': dict(np='पर्यटक बस स्टेसन', en='TOURIST BUS STATION', full=0.7, micro=0.15, counters=1, sheds=1, most=12),
  'bhaktapur': dict(np='भक्तपुर बसपार्क', en='BHAKTAPUR BUS PARK', full=0.75, micro=0.4, counters=2, sheds=2, most=26),
  'balkumari': dict(np='पर्यटक बसपार्क, बालकुमारी', en='TOURIST BUS PARK, BALKUMARI', full=0.6, micro=0.1, counters=1, sheds=1, most=12),
  'chabahil': dict(np='नेपाल यातायात, चाबहिल', en='NEPAL YATAYAT, CHABAHIL', full=0.9, micro=0.0, counters=1, sheds=0, most=8),
  'jorpati': dict(np='नेपाल यातायात', en='NEPAL YATAYAT', full=0.8, micro=0.0, counters=1, sheds=0, most=8),
  'kirtipur': dict(np='बस बिसौनी', en='BUS STATION', full=0.7, micro=0.4, counters=1, sheds=1, most=9),
  'swayambhu': dict(np='स्वयम्भू बसपार्क', en='SWAYAMBHU BUS PARK', full=0.65, micro=0.35, counters=1, sheds=2, most=30),
}
BUS, VAN = (1.25, 4.25), (0.98, 2.7)
chance = lambda a, b=0, c=0: (math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453) % 1.0


def houses(x0, z0, x1, z1):
  for i in range(int((x0 + HX) // FILE), int((x1 + HX) // FILE) + 1):
    for j in range(int((z0 + HZ) // FILE), int((z1 + HZ) // FILE) + 1):
      f = f'{ROOT}/public/world/valley/t/{i}_{j}.json'
      if os.path.exists(f):
        for r in json.load(open(f)):
          yield [(-HX + i * FILE + r[k] / 10, -HZ + j * FILE + r[k + 1] / 10) for k in range(2, len(r), 2)]


mid = lambda p: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
mix = lambda a, b, f: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
def corners(x, z, turn, w, l):
  """A rectangle `w` and `l` metres to each side; its nose points the way a vehicle turned by `turn` looks."""
  f, s = (-math.sin(turn), -math.cos(turn)), (math.cos(turn), -math.sin(turn))
  return [(x + s[0] * a * w + f[0] * b * l, z + s[1] * a * w + f[1] * b * l) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
def apart(p, q):
  """Two upright rectangles do not touch: some line of theirs has them on either side."""
  for r in (p, q):
    for a, b in zip(r, r[1:] + r[:1]):
      n = (b[1] - a[1], a[0] - b[0])
      u, v = [[t[0] * n[0] + t[1] * n[1] for t in s] for s in (p, q)]
      if max(u) < min(v) or max(v) < min(u): return True
  return False


def plan(key):
  park = PARKS[key]
  yard = YARDS[key]
  ring = [tuple(p) for p in yard['ring'][:-1]]
  if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) < 0: ring = ring[::-1]
  xs, zs = [p[0] for p in ring], [p[1] for p in ring]
  box = (min(xs) - 12, min(zs) - 12, max(xs) + 12, max(zs) + 12)
  roads = WORLD.near(box, 25)
  gone = [w for w in yard['within'] if w['id'] in park.get('hall', []) + park.get('roofs', [])]
  plans = [[tuple(q) for q in w['p'][:-1]] for w in gone]
  solid = [h for h in houses(*box) if math.dist(mid(h), mid(ring)) < 330 and not any(inside(mid(h), p) or inside(mid(p), h) for p in plans)]
  gap = lambda p: min((seg_distance(p, a, b) - h for a, b, h in roads), default=99)
  greens = [[tuple(q) for q in w['p'][:-1]] for w in yard['within'] if w['tags'].get('landuse') == 'grass']
  boxes = [(h, (min(p[0] for p in h), min(p[1] for p in h), max(p[0] for p in h), max(p[1] for p in h))) for h in solid + plans + greens]
  def wall(p):
    """Metres to the nearest building or lawn, up to six."""
    near = [h for h, (u0, v0, u1, v1) in boxes if u0 - 6 < p[0] < u1 + 6 and v0 - 6 < p[1] < v1 + 6]
    return 0 if any(inside(p, h) for h in near) else min((seg_distance(p, a, b) for h in near for a, b in zip(h, h[1:] + h[:1])), default=99)
  edge = lambda p: min(seg_distance(p, a, b) for a, b in zip(ring, ring[1:] + ring[:1])) * (1 if inside(p, ring) else -1)
  taken = []
  def fits(rect, road=0.5, house=0.9, rim=0.35, near=0.25):
    if any(not apart(rect, t) for t in taken): return False
    pts = [mix(a, b, k / 4) for a, b in zip(rect, rect[1:] + rect[:1]) for k in range(4)] + [mid(rect)]
    if any(edge(p) < rim for p in pts): return False
    # Only what is near enough to matter is measured.
    x0, z0, x1, z1 = min(p[0] for p in rect) - 1.5, min(p[1] for p in rect) - 1.5, max(p[0] for p in rect) + 1.5, max(p[1] for p in rect) + 1.5
    lanes = [r for r in roads if min(r[0][0], r[1][0]) - r[2] < x1 and max(r[0][0], r[1][0]) + r[2] > x0 and min(r[0][1], r[1][1]) - r[2] < z1 and max(r[0][1], r[1][1]) + r[2] > z0]
    if any(seg_distance(p, a, b) - h < road for a, b, h in lanes for p in pts): return False
    built = [h for h, (u0, v0, u1, v1) in boxes if u0 < x1 and u1 > x0 and v0 < z1 and v1 > z0]
    return not any(inside(p, h) or min(seg_distance(p, a, b) for a, b in zip(h, h[1:] + h[:1])) < house for h in built for p in pts)
  # The way in: where the yard's rim comes nearest to a road that is not one of its own lanes.
  own = [(a, b, h) for a, b, h in roads if edge(mix(a, b, 0.5)) > 3 and edge(a) > -4 and edge(b) > -4]
  public = [r for r in roads if r not in own]
  rim = [(mix(a, b, (k + 0.5) / n), a, b) for a, b in zip(ring, ring[1:] + ring[:1]) for n in [max(1, round(math.dist(a, b) / 2))] for k in range(n)]
  def way(q):
    d = min((seg_distance(q[0], a, b) - h for a, b, h in public), default=50)
    lane = min((seg_distance(q[0], a, b) for a, b, h in own), default=0)
    return d + lane * 1.5 + (0 if wall(q[0]) > 5 else 20) - (2 if math.dist(q[1], q[2]) > 12 else 0) + math.dist(q[0], mix(q[1], q[2], 0.5)) * 0.05
  door, a, b = min(rim, key=way)
  l = math.dist(a, b); e = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); inward = (-e[1], e[0])
  if 'gate' in park: door, inward = park['gate'][:2], (-math.sin(park['gate'][2]), -math.cos(park['gate'][2]))
  if edge((door[0] + inward[0], door[1] + inward[1])) < 0: inward = (-inward[0], -inward[1])
  made = {'id': key, 'np': park['np'], 'en': park['en'], 'at': [round(sum(xs) / len(xs), 1), round(sum(zs) / len(zs), 1)], 'ring': [[round(v, 1) for v in p] for p in ring], 'strip': bool(park.get('strip')),
          'halls': [[[round(v, 1) for v in q] for q in p] for w, p in zip(gone, plans) if w['id'] in park.get('hall', [])], 'roofs': [[[round(v, 1) for v in q] for q in p] for w, p in zip(gone, plans) if w['id'] in park.get('roofs', [])],
          'greens': [[[round(v, 1) for v in q] for q in g] for g in greens],
          'gate': [round(v, 3) for v in park['gate']] if 'gate' in park else None, 'counters': [], 'sheds': [], 'bays': [], 'empty': [], 'trees': [], 'lamps': []}
  made['r'] = round(max(math.dist(made['at'], p) for p in ring), 1)
  if not park.get('strip'):
    # Nothing in the mouth of the yard.
    m = (door[0] + inward[0] * 5, door[1] + inward[1] * 5)
    taken.append(corners(*m, math.atan2(-inward[0], -inward[1]), 4.4, 6))
  def stand(kind, long, deep, count, house=0.6):
    """Along the rim, looking in, near the gate first and well apart."""
    spots = sorted(rim, key=lambda q: abs(math.dist(q[0], door) - 14))
    for q, a, b in spots:
      if count <= 0: return
      l = math.dist(a, b)
      if l < long * 0.7: continue
      n = (-(b[1] - a[1]) / l, (b[0] - a[0]) / l)
      if edge((q[0] + n[0], q[1] + n[1])) < 0: n = (-n[0], -n[1])
      c = (q[0] + n[0] * (deep / 2 + 0.5), q[1] + n[1] * (deep / 2 + 0.5))
      # `turn` for a front that looks along n: the same as a vehicle's nose.
      turn = math.atan2(-n[0], -n[1])
      if fits(corners(*c, turn, long / 2 + 0.3, deep / 2), 0.4, house, 0.2):
        made[kind].append([round(c[0], 2), round(c[1], 2), round(turn, 3), long])
        # People stand before it.
        taken.append(corners(c[0] + n[0] * 1.1, c[1] + n[1] * 1.1, turn, long / 2 + 0.5, deep / 2 + 1.1))
        count -= 1
  stand('counters', 11.0 if key == 'gongabu' else 7.0, 3.4, park['counters'])
  if not park.get('strip'): stand('sheds', 12.0 if key == 'gongabu' else 8.0, 2.6, park['sheds'])
  bays = []
  def put(x, z, turn, van, k, rim=0.35, road=0.5):
    w, l = VAN if van else BUS
    r = corners(x, z, turn, w + 0.22, l + 0.15)
    if not fits(r, road, 0.9, rim): return False
    taken.append(r)
    if len(bays) < park['most'] and chance(k, 7, len(bays)) < park['full']: bays.append([round(x, 2), round(z, 2), round(turn, 3), 1 if van else 0, int(chance(k, len(bays), 11) * 12)])
    else: made['empty'].append([round(x, 2), round(z, 2), round(turn, 3), 1 if van else 0])
    return True
  if park.get('strip'):
    # One long row beside the road, noses the way the traffic runs (on the left), behind it a shed here and there.
    main = [r for r in roads if r[2] > 5]
    z = min(zs) + 6
    k = 0
    while z < max(zs) - 4:
      # The kerb: the last spot west of the road that is clear of it.
      x = max(xs) + 6
      while x > min(xs) - 14 and (min(seg_distance((x, z), a, b) - h for a, b, h in main) < 0 or x > max(xs) - 4 + 8 or min((seg_distance((x, z), a, b), (a, b)) for a, b, h in main)[1][0][0] < x): x -= 0.1
      a, b, _ = min(main, key=lambda r: seg_distance((x, z), r[0], r[1]))
      d = (a[0] - b[0], a[1] - b[1]) if a[1] < b[1] else (b[0] - a[0], b[1] - a[1])  # northward
      turn = math.atan2(d[0], d[1])  # nose south: vehicles keep left, so on the west side they go south
      van = chance(k, 5) < park['micro']
      w, l = VAN if van else BUS
      c = (x - w - 0.45, z)
      free = not (-1166 < z < -1127) and all(gap(p) > 0.25 and wall(p) > 0.5 for p in corners(*c, turn, w, l)) and all(apart(corners(*c, turn, w + 0.2, l + 0.6), t) for t in taken)
      if free and len(bays) < park['most']:
        taken.append(corners(*c, turn, w + 0.2, l + 0.6))
        if chance(k, 9) < park['full']: bays.append([round(c[0], 2), round(c[1], 2), round(turn, 3), 1 if van else 0, int(chance(k, 2) * 12)])
      if k % 7 == 3 and not (-1172 < z < -1120):
        s = (c[0] - 3.3, z)
        r = corners(*s, turn - math.pi / 2, 3.2, 0.9)
        if len(made['sheds']) < park['sheds'] and all(gap(p) > 0.5 and wall(p) > 0.6 for p in r) and all(apart(r, t) for t in taken):
          made['sheds'].append([round(s[0], 2), round(s[1], 2), round(turn + math.pi / 2, 3), 6.0]); taken.append(r)
      z += 6.6; k += 1
  else:
    # Rows either side of the yard's own lanes, noses to the lane.
    lines = sorted(own, key=lambda r: -math.dist(r[0], r[1]))
    k = 0
    for a, b, h in lines:
      l = math.dist(a, b)
      if l < 9: continue
      e = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
      for side in (-1, 1):
        n = (-e[1] * side, e[0] * side); s = 2.0
        while s < l - 1.5:
          k += 1; van = chance(k // 6, 5, 1) < park['micro']; w, d = VAN if van else BUS
          c = (a[0] + e[0] * (s + w) + n[0] * (h + 0.75 + d), a[1] + e[1] * (s + w) + n[1] * (h + 0.75 + d))
          s += (w * 2 + 0.62) if put(*c, math.atan2(n[0], n[1]), van, k) else 0.7
    # Then along the rim, noses in, wherever a way of eight metres is left before them.
    for a, b in sorted(zip(ring, ring[1:] + ring[:1]), key=lambda r: -math.dist(*r)):
      l = math.dist(a, b)
      if l < 7: continue
      e = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = (-e[1], e[0])
      if edge((mix(a, b, 0.5)[0] + n[0], mix(a, b, 0.5)[1] + n[1])) < 0: n = (-n[0], -n[1])
      s = 0.6
      while s < l - 1.5:
        k += 1; van = chance(k // 6, 5, 2) < park['micro']; done = False
        turn = math.atan2(-n[0], -n[1])
        # Further in where a road, as wide as the game draws it, reaches over the yard's edge.
        for off in (0.6, 1.2, 2.0, 2.8, 3.6):
          for v in (van, True) if park['micro'] else (False,):
            w, d = VAN if v else BUS
            c = (a[0] + e[0] * (s + w) + n[0] * (off + d), a[1] + e[1] * (s + w) + n[1] * (off + d))
            way_ = corners(c[0] + n[0] * (d + 3.2), c[1] + n[1] * (d + 3.2), turn, w * 0.8, 3.0)
            # Side by side with the last one if there is room to drive out; else lengthwise.
            if all(apart(way_, t) for t in taken) and all(edge(p) > -0.5 or gap(p) < 0.5 for p in way_) and all(wall(p) > 0.4 for p in way_) and put(*c, turn, v, k): done = True; break
            if key in ('tinkune', 'balkumari', 'chabahil', 'bagbazar', 'jorpati', 'greenline') and s + 2 * d < l:
              c = (a[0] + e[0] * (s + d) + n[0] * (off + w), a[1] + e[1] * (s + d) + n[1] * (off + w)); t2 = math.atan2(-e[0], -e[1])
              side_ = corners(c[0] + n[0] * (w + 1.6), c[1] + n[1] * (w + 1.6), t2, 1.4, d)
              if all(apart(side_, t) for t in taken) and put(*c, t2, v, k): done = True; w = d; break
          if done: break
        s += (w * 2 + 0.62) if done else 0.7
    # The board over the way in.
    for wide, off in [(w, o) for o in (0.7, 1.5, 2.5, 3.5, 4.5) for w in (9.0, 7.6, 6.4)]:
      if made['gate']: break
      posts = [(door[0] - inward[1] * g * wide / 2 + inward[0] * off, door[1] + inward[0] * g * wide / 2 + inward[1] * off) for g in (-1, 1)]
      if all(gap(p) > 0.5 and wall(p) > 0.5 for p in posts):
        made['gate'] = [round(door[0] + inward[0] * off, 2), round(door[1] + inward[1] * off, 2), round(math.atan2(-inward[0], -inward[1]), 3), wide]
  # Trees just inside the rim of a big yard, as round Gongabu.
  if made['r'] > 40 and not park.get('strip'):
    for a, b in zip(ring, ring[1:] + ring[:1]):
      l = math.dist(a, b); n = (-(b[1] - a[1]) / l, (b[0] - a[0]) / l) if l else (0, 0)
      if l and edge((mix(a, b, 0.5)[0] + n[0], mix(a, b, 0.5)[1] + n[1])) < 0: n = (-n[0], -n[1])
      for k in range(int(l // 11)):
        for s in (1.8, 3.2, 4.6):
          q = mix(a, b, (k + 0.3 + 0.4 * chance(k, l)) * 11 / l); q = (q[0] + n[0] * s, q[1] + n[1] * s)
          r = corners(*q, 0, 0.9, 0.9)
          if math.dist(q, door) > 9 and fits(r, 1.0, 2.6, 0.5):
            made['trees'].append([round(q[0], 2), round(q[1], 2), round(0.85 + 0.4 * chance(q[0], q[1]), 2)]); taken.append(r); break
  # Tall lamps where there is room.
  step = {'gongabu': 46, 'sundhara': 34}.get(key, 26)
  for i in range(int(min(xs) // step), int(max(xs) // step) + 1):
    for j in range(int(min(zs) // step), int(max(zs) // step) + 1):
      for t in range(14):
        p = ((i + chance(i, j, t)) * step, (j + chance(j, t, i)) * step)
        r = corners(*p, 0, 0.5, 0.5)
        if fits(r, 0.9, 1.0, 0.7): made['lamps'].append([round(p[0], 2), round(p[1], 2)]); taken.append(r); break
  made['bays'] = bays
  print(key, 'buses', sum(1 for v in bays if not v[3]), 'micro', sum(v[3] for v in bays), 'counters', len(made['counters']), 'sheds', len(made['sheds']), 'lamps', len(made['lamps']), 'gate', made['gate'])
  return made


if __name__ == '__main__':
  with Pool(4) as pool: out = pool.map(plan, PARKS, 1)
  json.dump(out, open(f'{ROOT}/src/world/valley/busparks.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
  if len(sys.argv) > 1:
    for p in out:
      x0, z0, x1, z1 = min(q[0] for q in p['ring']) - 12, min(q[1] for q in p['ring']) - 12, max(q[0] for q in p['ring']) + 12, max(q[1] for q in p['ring']) + 12
      k = min(1100 / (x1 - x0), 1100 / (z1 - z0)); P = lambda q: ' '.join(f'{(a[0] - x0) * k:.1f},{(a[1] - z0) * k:.1f}' for a in q)
      s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{(x1 - x0) * k:.0f}" height="{(z1 - z0) * k:.0f}"><rect width="100%" height="100%" fill="#dfe6d4"/><polygon points="{P(p["ring"])}" fill="#c9c6be" stroke="#c80" stroke-width="2"/>']
      s += [f'<line x1="{(a[0] - x0) * k}" y1="{(a[1] - z0) * k}" x2="{(b[0] - x0) * k}" y2="{(b[1] - z0) * k}" stroke="#555" stroke-linecap="round" stroke-width="{2 * h * k}"/>' for a, b, h in WORLD.near((x0, z0, x1, z1), 20)]
      s += [f'<polygon points="{P(h)}" fill="#a98"/>' for h in houses(x0, z0, x1, z1)]
      s += [f'<polygon points="{P(h)}" fill="#36c"/>' for h in p['halls'] + p['roofs']]
      s += [f'<polygon points="{P(corners(b[0], b[1], b[2], *(VAN if b[3] else BUS)))}" fill="{"#fff" if b[3] else "#2a7"}" stroke="#000"/>' for b in p['bays']]
      s += [f'<polygon points="{P(corners(c[0], c[1], c[2], c[3] / 2, 1.7))}" fill="#d33"/>' for c in p['counters']] + [f'<polygon points="{P(corners(c[0], c[1], c[2], c[3] / 2, 1.3))}" fill="#f90"/>' for c in p['sheds']]
      s += [f'<circle cx="{(q[0] - x0) * k}" cy="{(q[1] - z0) * k}" r="5" fill="#ff0" stroke="#000"/>' for q in p['lamps']]
      if p['gate']: s += [f'<polygon points="{P(corners(*p["gate"][:3], p["gate"][3] / 2, 0.4))}" fill="#f0f"/>']
      open(f'{sys.argv[1]}/{p["id"]}.svg', 'w').write('\n'.join(s) + '</svg>')
