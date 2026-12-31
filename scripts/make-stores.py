"""Bhat-Bhateni's thirteen valley stores and five malls: where each stands, its parking compound, bays,
gate and the road its customers come by. Writes src/world/valley/stores.json, which stores.ts draws and
Shoppers.tsx brings to life. Run: python scripts/make-stores.py [folder for check pictures]

Outlines are OpenStreetMap ways (ODbL), named below. Estimated, because no map shows them: every
compound's size, its bays and gate, the outlines marked `drawn`, and floors where not noted."""
import base64, json, math, os, struct, sys, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAT, LON = 27.69, 85.365
EAST, SOUTH = 111320 * math.cos(math.radians(LAT)), 110540

# way: outline on the map; c: middle the other numbers are measured from; front: the wall with the
# entrance, as two of the outline's corners (x east, z south); lot: from, to along the front and depth out
# from it; a, b: rows of bays before and beyond the aisle; gate: 'out' at a spot along the far side, or
# 'left'/'right' at the aisle's end (seen from above with the front facing down); road: spot the gate opens on.
SITES = [
  dict(id='bb-boudha', name='Bhat-Bhateni Boudha', np='बौद्ध', sign='BOUDHA', style='boudha', way=681814798, floors=6, c=(-1160, -3184), front=((-18, -25), (14, -19)), lot=(-19, 19, 23), a='cars', aisle=12.6, b='mix', gate=('out', 6.8), main=1),
  dict(id='bb-maharajgunj', name='Bhat-Bhateni Maharajgunj', np='महाराजगञ्ज', sign='MAHARAJGUNJ', style='maharajgunj', way=180233271, floors=6, c=(-2526, -5496), front=((14, 7.5), (-9.5, 36)), lot=(-16, 30, 13.5), a=None, aisle=4.2, b='mix', gate=('left', 0), road=(-19, 54)),
  dict(id='bb-koteshwor', name='Bhat-Bhateni Koteshwor', np='कोटेश्वर', sign='KOTESHWOR', style='koteshwor', way=916117657, floors=6, c=(-2026, 1687), front=((-17, -26), (22, -22)), lot=(-20, 9, 17.6), a='cars', aisle=12.6, b='bikes', gate=('right', 0), road=(-24, -30)),
  dict(id='bb-tangal', name='Bhat-Bhateni Tangal', np='टंगाल', sign='TANGAL', style='tangal', way=327410347, floors=5, c=(-3336, -3181), front=((-14, -14), (13, -8)), lot=(-15, 13, 21), a='cars', aisle=12.6, b='mix', gate=('right', 0), road=(-15, -25)),
  dict(id='bb-tokha', name='Bhat-Bhateni Tokha', np='टोखा', sign='TOKHA', style='bhaktapur', way=674687776, floors=6, c=(-3952, -6574), drawn=((-44, -17), (-17, -19.5), (-14.5, 9), (-42, 11)), front=((-17, -19.5), (-14.5, 9)), lot=(-13, 13, 17.5), a='cars', aisle=12.6, b='bikes', gate=('out', 0), main=1),
  dict(id='bb-anamnagar', name='Bhat-Bhateni Anamnagar', np='अनामनगर', sign='ANAMNAGAR', style='anamnagar', way=966189053, floors=5, c=(-3603, -315), front=((-13, 4), (5, 12)), lot=(-13, 9, 6.8), a='bikes', aisle=5.2, b=None, gate=('out', 6), main=1, ramp=5.6),
  dict(id='bb-kalanki', name='Bhat-Bhateni Kalanki', np='कलंकी', sign='KALANKI', style='kalanki', way=517503682, floors=2, c=(-7952, -80), front=((-8, 13), (31, 45)), lot=(-27, 24, 15), a=None, aisle=6.6, b='mix', gate=('right', 0), road=(32, 56)),
  dict(id='bb-balaju', name='Bhat-Bhateni Balaju', np='बालाजु', sign='BALAJU', style='balaju', way=650009761, floors=6, c=(-6257, -4028), front=((-12, -19), (-2, 22)), lot=(-21, 21, 21), a='cars', aisle=12.6, b='mix', gate=('left', 0), road=(-24, -22)),
  dict(id='bb-uwtc', name='Bhat-Bhateni UWTC', np='त्रिपुरेश्वर', sign='UWTC', style='uwtc', way=136435758, floors=7, c=(-5093, -461), front=((-62, 0), (35, 24)), lot=(-49, 49, 5.6), a='bikes', aisle=4.6, b=None, gate=('out', 36), main=1, ramp=40),
  dict(id='bb-patan', name='Bhat-Bhateni Patan', np='पाटन', sign='PATAN', style='patan', way=204256762, floors=6, c=(-4484, 1168), front=((-30, -27), (16, -11)), lot=(-24, 24, 6.2), a='bikes', aisle=4.9, b=None, gate=('out', 15), main=1, ramp=15),
  dict(id='bb-satdobato', name='Bhat-Bhateni Satdobato', np='सातदोबाटो', sign='SATDOBATO', style='anamnagar', way=494976801, floors=6, c=(-4205, 3638), front=((-16, 0), (-10, -14)), lot=(-9, 9, 7.6), a='bikes', aisle=5.4, b=None, gate=('out', 4), main=1, ramp=4.8),
  dict(id='bb-sanagaun', name='Bhat-Bhateni Sanagaun', np='सानागाउँ', sign='SANAGAUN', style='sanagaun', way=1362542754, floors=5, c=(-896, 4418), front=((-4.5, -24), (24, -19)), lot=(-17, 15, 22), a='cars', aisle=12.6, b='mix', gate=('left', 0), road=(29, -34)),
  dict(id='bb-bhaktapur', name='Bhat-Bhateni Bhaktapur', np='राधेराधे, भक्तपुर', sign='BHAKTAPUR', style='bhaktapur', way=697089978, floors=6, c=(3171, 1613), front=((-11, 18), (29, 28)), lot=(-24, 28, 21), a='cars', aisle=12.6, b='mix', gate=('right', 0), road=(52, 46)),
  dict(id='labim', name='Labim Mall', np='लबिम मल', sign='LABIM MALL', style='labim', way=134726867, floors=5, c=(-4722, 1421), front=((-13, 24.5), (11.5, 38)), lot=(-14, 14, 11), a='bikes', aisle=7, b=None, gate=('out', -9), main=1, ramp=-9.5),
  dict(id='eyeplex', name='Eyeplex Mall', np='आईप्लेक्स मल', sign='EYEPLEX MALL', style='eyeplex', way=916935778, floors=8, c=(-2815, -248), front=((-9.6, -11), (-13, 4.6)), lot=(-8, 8, 6), a='bikes', aisle=4.8, b=None, gate=('out', 4.5), main=1, ramp=5.3),
  dict(id='civil', name='Civil Mall', np='सिभिल मल', sign='CIVIL MALL', style='civil', way=239379146, floors=9, c=(-5181, -1032), drawn=((-13, -20), (34, -13), (33, -5), (51, -2.3), (47, 26), (-18, 17)), front=((51, -2.3), (47, 26)), lot=(-13, 14, 20), a=None, aisle=5.6, b='bikes', gate=('out', 7), main=1),
  dict(id='city-centre', name='City Centre Mall', np='सिटी सेन्टर', sign='CITY CENTRE', style='citycentre', way=906115084, floors=6, c=(-3810, -2162), front=((-3, -24), (50, -13)), lot=(-26, 26, 6), a='bikes', aisle=4.8, b=None, gate=('out', -19), main=1, ramp=-20),
  dict(id='city-square', name='City Square Mall', np='सिटी स्क्वायर मल', sign='CITY SQUARE MALL', style='citysquare', way=649042834, floors=9, c=(-4647, -5021), drawn=((-9.5, -17.5), (20.5, -12), (10.5, 3.6), (-11, 5)), front=((-11, 5), (10.5, 3.6)), lot=(-10.5, 10.5, 2.6), a=None, aisle=1.5, b=None, gate=('out', 6), ramp=6),
]

# ---- the map ----
cache = f'{ROOT}/node_modules/.cache/stores-osm.json'
if not os.path.exists(cache):
  q = '[out:json][timeout:60];way(id:%s);out geom;' % ','.join(str(s['way']) for s in SITES)
  ask = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'generic-client/1.0'})
  found = {e['id']: [[p['lat'], p['lon']] for p in e['geometry']] for e in json.load(urllib.request.urlopen(ask, timeout=90))['elements']}
  json.dump(found, open(cache, 'w'))
ways = {int(k): [((b - LON) * EAST, -(a - LAT) * SOUTH) for a, b in v[:-1]] for k, v in json.load(open(cache)).items()}
V = json.load(open(f'{ROOT}/public/world/nepal.json', encoding='utf8'))['valley']
N, HX, HZ, FILE = V['nodes'], V['halfX'], V['halfZ'], V['file']
at = lambda n: (N[n * 2] / 10, N[n * 2 + 1] / 10)
def seg(p, a, b):
  dx, dz = b[0] - a[0], b[1] - a[1]
  t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
  q = (a[0] + dx * t, a[1] + dz * t)
  return math.hypot(p[0] - q[0], p[1] - q[1]), q
def inside(p, ring):
  odd = False
  for a, b in zip(ring, ring[1:] + ring[:1]):
    if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: odd = not odd
  return odd
def houses(x, z, R):
  for i in range(int((x - R + HX) // FILE), int((x + R + HX) // FILE) + 1):
    for j in range(int((z - R + HZ) // FILE), int((z + R + HZ) // FILE) + 1):
      f = f'{ROOT}/public/world/valley/t/{i}_{j}.json'
      if not os.path.exists(f): continue
      for r in json.load(open(f)):
        p = [(-HX + i * FILE + r[k] / 10, -HZ + j * FILE + r[k + 1] / 10) for k in range(2, len(r), 2)]
        if math.hypot(p[0][0] - x, p[0][1] - z) < R: yield p

out, pics = [], []
for s in SITES:
  cx, cz = s['c']
  P = lambda p: (p[0] + cx, p[1] + cz)
  segs = [(at(a), at(b), r) for r in V['roads'] for a, b in zip(r[6:], r[7:]) if min(abs(at(a)[0] - cx), abs(at(b)[0] - cx)) < 330 and min(abs(at(a)[1] - cz), abs(at(b)[1] - cz)) < 330]
  gap = lambda p: min((seg(p, a, b)[0] - r[0] / 10 for a, b, r in segs), default=99)
  ring = [P(p) for p in s['drawn']] if 'drawn' in s else [tuple(p) for p in ways[s['way']]]
  front = [P(p) for p in s['front']]
  # The front as mapped: the corners nearest to the two written above.
  front = [min(ring, key=lambda q: math.dist(p, q)) for p in front]
  plan = [tuple(p) for p in ring]
  # Walls that reach into a road as the game draws it are moved back whole (as setback.ts does).
  ring = [list(p) for p in ring]; ends = [ring.index(list(p)) for p in front]
  for _ in range(12):
    moved = False
    for i in range(len(ring)):
      a, b = ring[i], ring[(i + 1) % len(ring)]; worst = None
      n = max(1, math.ceil(math.dist(a, b)))
      for k in range(n + 1):
        p = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
        for ra, rb, r in segs:
          d, q = seg(p, ra, rb); by = r[0] / 10 + 0.5 - d
          if by > 0.05 and (not worst or by > worst[0]): worst = (by, (p[0] - q[0]) / (d or 1), (p[1] - q[1]) / (d or 1))
      if worst:
        moved = True
        for q in (a, b): q[0] += worst[1] * worst[0]; q[1] += worst[2] * worst[0]
    if not moved: break
  A, B = ring[ends[0]], ring[ends[1]]
  shift = max(math.dist(p, q) for p, q in zip(ring, plan))
  mx, mz, L = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, math.dist(A, B)
  nx, nz = (B[1] - A[1]) / L, -(B[0] - A[0]) / L
  if sum(inside((mx + nx * k, mz + nz * k), ring) for k in range(1, 12)) > 5: nx, nz = -nx, -nz
  angle = math.atan2(-nx, nz)
  U, W = (math.cos(angle), math.sin(angle)), (nx, nz)
  world = lambda u, v, mx=mx, mz=mz, U=U, W=W: (mx + U[0] * u + W[0] * v, mz + U[1] * u + W[1] * v)
  u0, u1, depth = s['lot']; va = s['aisle']
  lot = [world(u0, 0), world(u1, 0), world(u1, depth), world(u0, depth)]
  if (gu := s['gate'][1] if s['gate'][0] == 'out' else None) is None: gate = world(u0 if s['gate'][0] == 'left' else u1, va)
  else: gate = world(gu, depth)
  # The bays: cars 2.6 m apart, motorbikes 0.95, none before the door, in the gate's way or on a road.
  bays = []
  def row(kind, v, face, a, b):
    step, hl, hw = (2.6, 2.0, 0.85) if kind == 'car' else (0.95, 1.0, 0.4)
    n = int((b - a) / step)
    for i in range(n):
      u = a + (b - a - n * step) / 2 + (i + 0.5) * step
      if v < va and (abs(u) < 4.2 + hw or 'ramp' in s and abs(u - s['ramp']) < 3.2 + hw): continue
      if v > va and gu is not None and abs(u - gu) < 3.3 + hw: continue
      if v < va and gu is not None and depth - va < 3 and abs(u - gu) < 2 + hw: continue
      spots = [world(u + p * hw, v + q * hl) for p in (-1, 0, 1) for q in (-1, -.5, 0, .5, 1)]
      if any(gap(p) < 0.3 or inside(p, ring) for p in spots): continue
      bays.append([round(u, 2), round(v, 2), face, 0 if kind == 'car' else 1])
  if s['a'] == 'cars': row('car', 7.1, -1, u0 + 0.6, u1 - 0.6)
  if s['a'] == 'bikes': row('bike', 1.9, -1, u0 + 0.6, u1 - 0.6)
  vb = va + (2.6 if s['a'] is None else 3.1)
  if s['b'] == 'mix':
    m = u0 + (u1 - u0) * 0.6; row('car', vb + 2.1, 1, u0 + 0.6, m); row('bike', vb + 1.1, 1, m + 0.6, u1 - 0.6)
  if s['b'] == 'bikes': row('bike', vb + 1.0, 1, u0 + 0.6, u1 - 0.6)
  bikes = [b for b in bays if b[3]]
  # Not every bike stand needs a customer of its own: at most fourteen, spread along the rows.
  bays = [b for b in bays if not b[3]] + [bikes[int(k * len(bikes) / min(14, len(bikes)))] for k in range(min(14, len(bikes)))]
  # A low wall round the compound: never across a road, the gate or the shop's own front.
  rail = []
  for (pa, qa), (pb, qb) in (((u0, 1), (u0, depth)), ((u1, 1), (u1, depth)), ((u0, depth), (u1, depth))):
    n = max(1, round(math.dist((pa, qa), (pb, qb)) / 2)); run = None
    for i in range(n):
      a, b = [(pa + (pb - pa) * t / n, qa + (qb - qa) * t / n) for t in (i, i + 1)]
      way = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (0, .5, 1)]
      gl = (gu, depth) if gu is not None else (u0 if s['gate'][0] == 'left' else u1, va)
      clear = all(gap(world(*p)) > 0.5 and not inside(world(*p), ring) and math.dist(p, gl) > 4.2 for p in way) and depth > 6.9
      if clear: run = [run[0], run[1], b[0], b[1]] if run else [*a, *b]
      if run and (not clear or i == n - 1): rail.append([round(x, 2) for x in run]); run = None
  # Houses the map has where the compound is now.
  gone, thin = [], []
  R = max(math.dist((mx, mz), p) for p in ring + lot) + 60
  core = [world(u0 + 1, 0.5), world(u1 - 1, 0.5), world(u1 - 1, depth - 1), world(u0 + 1, depth - 1)]
  for h in houses(mx, mz, R):
    hx, hz = sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h)
    pts = h + [(hx, hz)] + [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(h, h[1:] + h[:1])] + [((a[0] + hx) / 2, (a[1] + hz) / 2) for a in h]
    mid = [(sum(p[0] for p in ring) / len(ring) * .15 + p[0] * .85, sum(p[1] for p in ring) / len(ring) * .15 + p[1] * .85) for p in ring]
    if any(inside(p, mid) or inside(p, core) for p in pts) or any(inside(p, h) for p in core + mid): gone.append([round(hx, 1), round(hz, 1)]); thin.append(h)
  # The road outside: in by one way and out by the other where it is one-way, some 70 m of each.
  target = P(s['road']) if 'road' in s else gate
  _, foot, ra, rb, rr = min(((*seg(target, a, b), a, b, r) for a, b, r in segs if r[1] > 1 or not s.get('main')), key=lambda t: t[0])
  links = {}
  for r in V['roads']:
    for a, b in zip(r[6:], r[7:]):
      links.setdefault(a, []).append((b, r, 1)); links.setdefault(b, []).append((a, r, -1))
  names = {at(n): n for r in [rr] for n in r[6:]}
  def walk(first, towards):
    """Along the road from the gate; `towards` -1 follows traffic backwards."""
    path, n, r = [foot], first, rr
    left = 75 - math.dist(foot, at(n)); prev = foot
    while True:
      p = at(n)
      path.append(p)
      if left <= 0: break
      options = []
      for m, r2, way in links.get(n, []):
        q = at(m)
        if math.dist(q, prev) < 0.05 or r2[2] & 1 and way != towards: continue
        l1, l2 = math.dist(prev, p) or 1, math.dist(p, q) or 1
        straight = ((p[0] - prev[0]) * (q[0] - p[0]) + (p[1] - prev[1]) * (q[1] - p[1])) / l1 / l2
        if straight > 0.2: options.append((straight + 0.08 * min(r2[1], 4), m, r2))
      if not options: break
      _, m, r = max(options, key=lambda t: t[0])
      prev = p; left -= math.dist(p, at(m)); n = m
    return path
  a, b = names[ra], names[rb]
  ways2 = []
  for first, towards in ((a, 1), (b, 1), (a, -1), (b, -1)):
    along = 1 if first == b else -1
    if rr[2] & 1 and along != towards: ways2.append(None); continue
    ways2.append(walk(first, towards))
  long = lambda p: sum(math.dist(x, y) for x, y in zip(p, p[1:]))
  # A drive that runs on into the compound is the aisle, not the way there.
  within = lambda p: sum(inside((x[0] + (y[0] - x[0]) * k / 10, x[1] + (y[1] - x[1]) * k / 10), lot + []) for x, y in zip(p, p[1:]) for k in range(11))
  best = lambda p: min(long(p), 90) - 40 * within(p)
  into = sorted([p for p in ways2[2:] if p], key=best, reverse=True)[0][::-1]
  outof = sorted([p for p in ways2[:2] if p], key=best, reverse=True)[0]
  lane = 0 if rr[2] & 1 else min(rr[0] / 10 * 0.45, 1.8)
  r1 = lambda l: [[round(p[0], 1), round(p[1], 1)] for p in l]
  site = dict(id=s['id'], name=s['name'], np=s['np'], sign=s['sign'], style=s['style'], floors=s['floors'], drawn='drawn' in s, ring=r1(ring), front=ends, at=[round(mx, 2), round(mz, 2)], angle=round(angle, 4), length=round(L, 2),
    lot=[u0, u1, depth], aisle=va, gate=[s['gate'][0], gu or 0], ramp=s.get('ramp'), bays=bays, rail=rail, gone=gone, into=r1(into), out=r1(outof), lane=round(lane, 2), half=rr[0] / 10)
  out.append(site)
  print(f"{s['id']:15} front {L:5.1f} m  cars {sum(b[3] == 0 for b in bays):2}  bikes {sum(b[3] for b in bays):2}  road in {long(into):3.0f} m out {long(outof):3.0f} m  gate to road {math.dist(gate, foot):4.1f} m  houses cleared {len(gone)}  wall moved {shift:.1f} m")
  pics.append((s, ring, lot, bays, world, into, outof, gate, foot, thin, segs))
with open(f'{ROOT}/src/world/valley/stores.json', 'w', encoding='utf8') as f:
  f.write('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False) for s in out) + '\n]\n')

if len(sys.argv) > 1:
  from PIL import Image, ImageDraw
  K = 5.4; S = 540; sheet = Image.new('RGB', (S * 6, S * 3))
  for i, (s, ring, lot, bays, world, into, outof, gate, foot, thin, segs) in enumerate(pics):
    im = Image.new('RGB', (S - 4, S - 4), '#e8e6dc'); d = ImageDraw.Draw(im); ox, oz = world(0, 6)
    T = lambda p: ((p[0] - ox) * K + S / 2, (p[1] - oz) * K + S / 2)
    for h in houses(ox, oz, 90): d.polygon([T(p) for p in h], fill='#b9a890', outline='#776')
    for h in thin: d.polygon([T(p) for p in h], fill='#e6b8b0', outline='#a55')
    for a, b, r in segs: d.line([T(a), T(b)], fill='#777' if r[1] > 1 else '#99a', width=int(r[0] / 5 * K))
    d.polygon([T(p) for p in lot], outline='#080'); d.line([T(p) for p in ring + ring[:1]], fill='#d00', width=3)
    for u, v, f, k in bays:
      hw, hl = (0.4, 1.0) if k else (0.85, 2.0); d.polygon([T(world(u + a * hw, v + b * hl)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], fill='#26c' if not k else '#0a7')
    d.line([T(p) for p in into], fill='#0f0', width=2); d.line([T(p) for p in outof], fill='#f0f', width=2); d.line([T(foot), T(gate)], fill='#f80', width=3)
    d.text((6, 6), s['id'], fill='#00f'); sheet.paste(im, ((i % 6) * S, (i // 6) * S))
  sheet.crop((0, 0, S * 6, S * 3)).save(f'{sys.argv[1]}/lots.png')
  for k in range(6): sheet.crop((k % 2 * S * 3, k // 2 * S, k % 2 * S * 3 + S * 3, (k // 2 + 1) * S)).save(f'{sys.argv[1]}/lots{k}.png')
