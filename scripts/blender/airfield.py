# The airfield of Tribhuvan International Airport: runway, taxiways, aprons, stands, lights and the fence.
#
# Measured: every line and outline, the widths of the taxiways and the 45 m runway, the stands and helipads with
# their numbers, the service roads, the fuel tanks and the boundary, from OpenStreetMap (data/airport.json,
# made by scripts/make-airport.py). Markings follow the ordinary international pattern for such a runway.
# ESTIMATED: where masts, windsocks, signs, landing lights and the blast fence stand; the tanks' height.
# No aircraft here and no moving vehicles: the game itself moves those (src/world/airport).
import json, math
import facade
from airparts import STEEL, WHITE, Spot, bar, fence, limb, mast, wide
from common import DATA, Build, chance, clearance, inside
from facade import Site, outline
from parks import lathe

CIVIC = json.load(open(f'{DATA}/civic.json', encoding='utf8'))
MORE = json.load(open(f'{DATA}/airport.json', encoding='utf8'))
FIELD = MORE['stands']
APRONS = ('apron', 'apronNorth', 'apronEast', 'apronMaintenance')
YELLOW, PAINT = '#f2b51c', '#f4f4ef'
NORTH, SOUTH_END = tuple(CIVIC['runwayNorth'][0]), tuple(CIVIC['runwaySouth'][-1])
STRIP = [NORTH, SOUTH_END]
LONG = math.dist(*STRIP)
WAY = ((SOUTH_END[0] - NORTH[0]) / LONG, (SOUTH_END[1] - NORTH[1]) / LONG)
SIDE = (-WAY[1], WAY[0])
# The last bend of the wide-body aircraft before take-off needs more room than the map's turning pad.
TURNING = (-48, -2025)


def spot(along, across):
    return (NORTH[0] + WAY[0] * along + SIDE[0] * across, NORTH[1] + WAY[1] * along + SIDE[1] * across)


def cut(poly, axis, limit, keep):
    out = []
    for a, c in zip(poly, poly[1:] + poly[:1]):
        ia, ic = (a[axis] - limit) * keep >= 0, (c[axis] - limit) * keep >= 0
        if ia:
            out.append(a)
        if ia != ic:
            t = (limit - a[axis]) / (c[axis] - a[axis])
            out.append(tuple(a[i] + (c[i] - a[i]) * t for i in (0, 1)))
    return out


def shade(colour, k):
    return '#' + ''.join(f'{max(0, min(255, round(int(colour[i:i + 2], 16) * k))):02x}' for i in (1, 3, 5))


def pave(b, mat, ring, ground, lift, colour, cell, vary=0.0):
    """An outline laid on the ground in cells, following its slope, with true edges."""
    ring = outline(ring)
    xs = [p[0] for p in ring]
    for i in range(math.floor(min(xs) / cell), math.ceil(max(xs) / cell)):
        part = cut(cut(ring, 0, i * cell, 1), 0, (i + 1) * cell, -1)
        if len(part) < 3:
            continue
        for j in range(math.floor(min(p[1] for p in part) / cell), math.ceil(max(p[1] for p in part) / cell)):
            q = cut(cut(part, 1, j * cell, 1), 1, (j + 1) * cell, -1)
            clean = [p for k, p in enumerate(q) if math.dist(p, q[k - 1]) > 0.01]
            if len(clean) >= 3 and abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(clean, clean[1:] + clean[:1]))) > 0.004:
                tone = shade(colour, 1 - vary / 2 + vary * chance(i, j, lift)) if vary else colour
                b.face(mat, [(x, ground(x, z) + lift, z) for x, z in clean], tone, uv=[(x / 4, -z / 4) for x, z in clean])


def strip(line, broad):
    """The outline of a line drawn `broad` metres across."""
    left, right = [], []
    for k, p in enumerate(line):
        a, c = line[max(0, k - 1)], line[min(len(line) - 1, k + 1)]
        d = math.dist(a, c) or 1
        n = (-(c[1] - a[1]) / d * broad / 2, (c[0] - a[0]) / d * broad / 2)
        left.append((p[0] + n[0], p[1] + n[1]))
        right.append((p[0] - n[0], p[1] - n[1]))
    return left + right[::-1]


def along(line, step, start=0.0):
    """Places every `step` metres along a line, each with its direction."""
    left, out = start, []
    for a, c in zip(line, line[1:]):
        d = math.dist(a, c)
        while left <= d and d:
            out.append(((a[0] + (c[0] - a[0]) * left / d, a[1] + (c[1] - a[1]) * left / d), ((c[0] - a[0]) / d, (c[1] - a[1]) / d)))
            left += step
        left -= d
    return out


def airfield(detail, ground, solid, data, world, lists):
    b = Build()
    segments = world.near((-1275, -2310, -90, 945), 10)
    cell = (15, 30, 60)[detail]
    # A line of paint is cut on the same grid as the paving under it, so neither shows through the other.
    def paint(ring, colour=PAINT, lift=0.125):
        pave(b, 'marking', ring, ground, lift, colour, cell)
    def stroke(line, broad, colour=YELLOW, lift=0.125):
        for a, c in zip(line, line[1:]):
            if math.dist(a, c) > 0.05:
                paint(strip([a, c], broad), colour, lift)
    def box(u0, u1, v0, v1, colour=PAINT):
        paint([spot(u0, v0), spot(u1, v0), spot(u1, v1), spot(u0, v1)], colour)

    # ---- paving
    for name, tone in (('apron', '#d6d2c6'), ('apronNorth', '#cdcac0'), ('apronEast', '#cfccc2'), ('apronMaintenance', '#c9c6bc')):
        pave(b, 'tarmac', [tuple(p) for p in CIVIC[name]], ground, 0.04, tone, cell, 0.12)
    pave(b, 'tarmac', [tuple(p) for p in MORE['apronMilitary']], ground, 0.04, '#c9c6bc', cell, 0.12)
    grey = '#a5a5a3'
    for k, way in enumerate(FIELD['pave']):
        line = [tuple(p) for p in way['line']]
        # F is drawn broader: the shoulder reaches the apron's edge, 3 m off on the map.
        broad = 31 if way['what'] == 'F' else way['width'] + 2
        pave(b, 'tarmac', strip(line, broad), ground, 0.05 + k * 0.0004, grey, cell, 0.08)
    for p in FIELD['stands']:
        # Rounded corners where a stand's line leaves the taxiway.
        if p['id'][0] == 'D':
            pave(b, 'tarmac', strip([tuple(q) for q in p['line']], 14), ground, 0.062, grey, cell, 0.08)
    tx, tz = TURNING
    pad = [(tx, tz), (tx - SIDE[0] * 50, tz - SIDE[1] * 50), (tx - SIDE[0] * 54 - WAY[0] * 45, tz - SIDE[1] * 54 - WAY[1] * 45), (tx - SIDE[0] * 44 - WAY[0] * 85, tz - SIDE[1] * 44 - WAY[1] * 85), (tx - WAY[0] * 95, tz - WAY[1] * 95)]
    pave(b, 'tarmac', pad, ground, 0.062, grey, cell, 0.08)
    pave(b, 'tarmac', strip(STRIP, 45), ground, 0.085, '#8b8b8c', cell, 0.1)
    if detail < 2:
        # Rubber worn into the runway where wheels meet it, darker down the middle.
        for u0, u1, v in ((330, 900, 5.5), (LONG - 1000, LONG - 330, 5.5)):
            for f in (-1, 1):
                pave(b, 'tarmac', [spot(u0, f * v - 2.2), spot(u1, f * v - 1.6), spot(u1, f * v + 1.6), spot(u0, f * v + 2.2)], ground, 0.1, '#69696b', cell)

    # ---- the runway's paint
    for v in (-21.8, 20.9):
        box(0, LONG, v, v + 0.9)
    if detail < 2:
        for k in range(int((LONG - 400) / 50)):
            box(200 + k * 50, 230 + k * 50, -0.45, 0.45)
    for end in (0, 1):
        # Piano keys, the runway's number, and the touchdown and aiming marks. Landing planes come over the end.
        edge = (math.dist(NORTH, CIVIC['runwayNorth'][-1]), LONG - math.dist(SOUTH_END, CIVIC['runwaySouth'][0]))[end]
        f = 1 if end == 0 else -1
        def mark(a, c, v0, v1):
            p, q = edge + f * a, edge + f * c
            box(min(p, q), max(p, q), v0, v1)
        for k in range(6):
            for v in (3 + k * 3.2, -4.8 - k * 3.2):
                mark(6, 36, v, v + 1.8)
        mark(0, 1.8, -21.5, 21.5)
        for v in (9, -17):
            mark(385, 425, v, v + 8)
        if detail == 2:
            continue
        for a in (150, 300, 450, 600):
            for v in (9, 12, 15) if a == 150 else (9, 12) if a == 300 else (9,):
                mark(a, a + 22.5, v, v + 1.8)
                mark(a, a + 22.5, -v - 1.8, -v)
        # The numbers read toward a pilot coming in: 20 from the north, 02 from the south.
        facade._signs = facade._signs or json.load(open(f'{DATA}/signs.json'))
        g = facade._signs['runwaySouth' if end == 0 else 'runwayNorth']
        k = 11 / g['h']
        for x0, y0, x1, y1 in g['rects']:
            flip = 1 if end == 0 else -1
            v0, v1 = sorted(((x0 - g['w'] / 2) * k * flip, (x1 - g['w'] / 2) * k * flip))
            mark(46 + y0 * k * 1.4, 46 + y1 * k * 1.4, v0, v1)

    # ---- taxi lines, holding places, stands
    on_runway = lambda p: abs((p[0] - NORTH[0]) * SIDE[0] + (p[1] - NORTH[1]) * SIDE[1])
    if detail < 2:
        for way in FIELD['pave']:
            line = [tuple(p) for p in way['line']]
            stroke(line, 0.3 if detail == 0 else 0.5)
            # Two whole and two broken bars, 75 m from the runway's middle, on every way that leads to it.
            if way['what'] == 'F':
                continue
            for a, c in zip(line, line[1:]):
                da, dc = on_runway(a), on_runway(c)
                if (da - 62) * (dc - 62) < 0:
                    t = (62 - da) / (dc - da)
                    p = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
                    d = math.dist(a, c)
                    e = ((c[0] - a[0]) / d * (1 if dc < da else -1), (c[1] - a[1]) / d * (1 if dc < da else -1))
                    n = (-e[1], e[0])
                    at = lambda o, v: (p[0] + e[0] * o + n[0] * v, p[1] + e[1] * o + n[1] * v)
                    for o in (-0.9, -0.3):
                        stroke([at(o, -11), at(o, 11)], 0.3)
                    for o in (0.3, 0.9):
                        for k in range(12):
                            stroke([at(o, -11 + k * 1.83), at(o, -10.1 + k * 1.83)], 0.3)
                    for f in (-1, 1):
                        board(b, solid, ground, at(-2, f * 15), math.atan2(e[0], e[1]) + math.pi, '#b3171d', 'runwayNorth', detail)
    for p in FIELD['stands']:
        stand(b, p, stroke, paint, ground, detail)
    for h in FIELD['helipads']:
        x, z, r = h['x'], h['z'], h['r']
        n = (32, 20, 12)[detail]
        ring = lambda q: [(x + q * math.cos(k * math.tau / n), z + q * math.sin(k * math.tau / n)) for k in range(n)]
        pave(b, 'tarmac', ring(r + 1.5), ground, 0.06, '#8f9390', cell)
        out, inn = ring(r), ring(r - 0.5)
        for k in range(n):
            paint([out[k], out[(k + 1) % n], inn[(k + 1) % n], inn[k]], PAINT, 0.13)
        for a, c in (((-1.7, -3), (-1.7, 3)), ((1.7, -3), (1.7, 3)), ((-1.7, 0), (1.7, 0))):
            stroke([(x + a[0], z + a[1]), (x + c[0], z + c[1])], 0.7, PAINT, 0.13)
    if detail < 2:
        # Service roads across the apron: whole white edges, a broken middle.
        paved = [outline([tuple(q) for q in CIVIC[n]]) for n in APRONS]
        for way in FIELD['serviceRoads']:
            line = [tuple(p) for p in way['line']]
            for f in (-1, 1):
                edge = strip(line, 7.4)[:len(line)] if f < 0 else strip(line, 7.4)[len(line):]
                if detail == 0:
                    for a, c in zip(edge, edge[1:]):
                        # Left open where another service road joins.
                        for (p, e) in along([a, c], 3.0, 1.5):
                            if any(inside(p, g) for g in paved) and all(w is way or near(p, w['line']) > 3.9 for w in FIELD['serviceRoads']):
                                stroke([(p[0] - e[0] * 1.5, p[1] - e[1] * 1.5), (p[0] + e[0] * 1.5, p[1] + e[1] * 1.5)], 0.16, PAINT)
            for p, e in along(line, 6.0, 3.0):
                if not any(inside(p, g) for g in paved):
                    continue
                stroke([(p[0] - e[0], p[1] - e[1]), (p[0] + e[0], p[1] + e[1])], 0.14, PAINT)

    lights(b, ground, detail, segments)
    masts(b, solid, ground, segments, detail)
    windsock(b, solid, ground, spot(620, -75), detail)
    windsock(b, solid, ground, spot(LONG - 700, 60), detail)
    tanks(b, solid, ground, detail)
    blast(b, solid, ground, segments, detail)
    boundary(b, solid, ground, segments, detail)
    return b


def near(p, line):
    from common import seg_distance
    return min(seg_distance(p, a, c) for a, c in zip(line, line[1:]))


def stand(b, p, stroke, paint, ground, detail):
    """The yellow line in, the bar where the nose wheel stops, the number and the red edge."""
    line = [tuple(q) for q in p['line']]
    if p['cls'] == 'keep clear':
        if detail < 2:
            a, c = line[0], line[-1]
            d = math.dist(a, c)
            e = ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
            n = (-e[1], e[0])
            for k in range(6):
                o = d - 6 - k * 6
                stroke([(a[0] + e[0] * o - n[0] * 5, a[1] + e[1] * o - n[1] * 5), (a[0] + e[0] * (o + 5) + n[0] * 5, a[1] + e[1] * (o + 5) + n[1] * 5)], 0.4, '#c5281c')
        return
    stroke(line, (0.22, 0.4, 0.8)[detail])
    if detail == 2 or 'nose' not in p:
        return
    a, c = line[0], line[-1]
    d = math.dist(a, c)
    e = ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
    n = (-e[1], e[0])
    back = {'wide': 7.0, 'narrow': 5.0, 'turboprop': 1.5}.get(p['cls'], 2.0)
    f = 1 if p['nose'][0] * e[0] + p['nose'][1] * e[1] > 0 else -1
    o = (p['x'] - e[0] * back * f, p['z'] - e[1] * back * f)
    at = lambda u, v: (o[0] + e[0] * u + n[0] * v, o[1] + e[1] * u + n[1] * v)
    stroke([at(0, -2.4), at(0, 2.4)], 0.4)
    # The number stands in a black square beside the line, read by a pilot rolling in.
    size = 2.6
    text = p['id']
    long = sum(wide(f'glyph{g}', size) for g in text)
    u0, v0 = -20, 4.2
    paint([at(u0 - 0.7, v0 - 0.6), at(u0 + size + 0.7, v0 - 0.6), at(u0 + size + 0.7, v0 + long + 0.6), at(u0 - 0.7, v0 + long + 0.6)], '#26282a', 0.125)
    signs, v = facade._signs, v0
    if detail == 0:
        for g in text:
            s = signs[f'glyph{g}']
            k = size / s['h']
            for x0, y0, x1, y1 in s['rects']:
                paint([at(u0 + y0 * k, v + x0 * k), at(u0 + y1 * k, v + x0 * k), at(u0 + y1 * k, v + x1 * k), at(u0 + y0 * k, v + x1 * k)], YELLOW, 0.145)
            v += wide(f'glyph{g}', size)
    half = {'wide': 33, 'narrow': 20, 'turboprop': 15}.get(p['cls'], 12)
    reach = {'wide': 66, 'narrow': 42, 'turboprop': 28}.get(p['cls'], 18)
    # The red line round the parked aircraft: vehicles wait outside it.
    for g in (1, -1):
        stroke([at(9 * f, 0), at(5 * f, g * 6), at(-reach * 0.34 * f, g * half), at(-reach * 0.75 * f, g * half)], 0.16, '#c5281c')
    for k in range(3):
        for g in (1, -1):
            stroke([at(-reach * 0.5 * f + k * 1.6, g * (half + 1.0)), at(-reach * 0.5 * f + k * 1.6 + 1.0, g * (half + 3.4))], 0.14, '#c5281c')


def board(b, solid, ground, p, yaw, back, key, detail):
    """A low lit board beside a taxiway."""
    q = Spot(type('Y', (), dict(b=b, solid=solid, detail=detail)), (p[0], ground(*p), p[1]), yaw)
    for x in (-0.9, 0.9):
        q.bx('metal', x, 0, 0, 0.07, 0.4, 0.07, '#d8a51f')
    q.bx('panel', 0, 0.35, 0, 2.3, 0.95, 0.22, back)
    if detail == 0:
        q.write(key, 0, 0.55, 0.12, 0.55, '#ffffff')
        q.hard(0, 0, 0, 2.3, 1.3, 0.3)


def bulb(b, p, y, colour, detail):
    if detail == 0:
        b.tube('metal', (p[0], y, p[1]), 0.05, 0.05, 0.22, 4, '#d8a51f', cap=False)
        b.tube('panel', (p[0], y + 0.22, p[1]), 0.09, 0.06, 0.14, 5, colour)
    else:
        b.tube('panel', (p[0], y + 0.1, p[1]), 0.14, 0.02, 0.3, 3, colour, cap=False)


def lights(b, ground, detail, segments):
    """White lights down the runway, green and red across its ends, blue ones by the taxiways, and the four
    lamps that show a pilot the slope."""
    if detail == 2:
        return
    def put(p, colour):
        if clearance(p, segments) > 0.3:
            bulb(b, p, ground(*p), colour, detail)
    for k in range(int(LONG / 60) + 1):
        for v in (-24.2, 24.2):
            u = k * 60
            put(spot(u, v), '#ffd98a' if u < 600 or u > LONG - 600 else '#fff4d6')
    for u, colour in ((-1.5, '#39d36a'), (LONG + 1.5, '#39d36a')):
        for k in range(16):
            put(spot(u, -21 + k * 2.8), colour)
    for u, f in ((-30, -1), (LONG + 30, 1)):
        for row in range(5):
            for k in range(-2, 3):
                p = spot(u + f * row * 30, k * 1.2)
                put(p, '#fff4d6')
    ways = [[tuple(p) for p in w['line']] for w in FIELD['pave']]
    others = [strip(STRIP, 46)] + [strip(w, 22) for w in ways] + [[tuple(p) for p in CIVIC[n]] for n in APRONS]
    seen = []
    for k, line in enumerate(ways):
        for p, e in along(line, 30, 15):
            for f in (-1, 1):
                q = (p[0] - e[1] * f * 13.2, p[1] + e[0] * f * 13.2)
                if any(inside(q, o) for o in others) or any(math.dist(q, w) < 14 for w in seen):
                    continue
                seen.append(q)
                put(q, '#3f7dff')
    # Four lamps in a row, each set at its own angle: two show white, two red.
    for u, f in ((330, 1), (LONG - 330, -1)):
        for k in range(4):
            p = spot(u, f * (34 + k * 9))
            y = ground(*p)
            q = Spot(type('Y', (), dict(b=b, solid=None, detail=1)), (p[0], y, p[1]), math.atan2(-WAY[0] * f, -WAY[1] * f))
            q.bx('paint', 0, 0.35, 0, 1.1, 0.42, 0.9, '#e8681f')
            q.bx('concrete', 0, 0, 0, 1.6, 0.12, 1.5, '#bdb9b0')
            for x in (-0.4, 0.4):
                q.bx('metal', x, 0.1, 0, 0.08, 0.3, 0.08, STEEL)
            q.bx('panel', 0, 0.45, 0.46, 0.8, 0.2, 0.02, '#ffffff' if k < 2 else '#ff3b30')


def masts(b, solid, ground, segments, detail):
    """Tall floodlight masts between the terminal and the stands, and the stands' own number boards."""
    west = next(w for w in FIELD['serviceRoads'] if w['osm'] == 1453500830)['line']
    line = [tuple(p) for p in west if p[1] > -1262 and p[1] < -735]
    for p, e in along(line, 62, 26):
        n = (-e[1], e[0]) if -e[1] < 0 else (e[1], -e[0])
        q = (p[0] + n[0] * 10, p[1] + n[1] * 10)
        if clearance(q, segments) > 2.5:
            mast(b, q[0], ground(*q), q[1], detail, 24.0, solid)
    for q in ((-560, -1500), (-532, -1600), (-560, -1690)):
        if clearance(q, segments) > 2 and all(near(q, w['line']) > w['width'] / 2 + 4 for w in FIELD['pave']) and all(near(q, w['line']) > 16 for w in FIELD['stands']):
            mast(b, q[0], ground(*q), q[1], detail, 20.0, solid)


def windsock(b, solid, ground, p, detail):
    x, z = p
    y = ground(x, z)
    b.tube('metal', (x, y, z), 0.09, 0.05, 6.4, (8, 6, 4)[detail], '#eceae2')
    n = (12, 8, 5)[detail]
    if detail < 2:
        ring = [(x + 5 * math.cos(k * math.tau / 24), z + 5 * math.sin(k * math.tau / 24)) for k in range(24)]
        inn = [(x + 4 * math.cos(k * math.tau / 24), z + 4 * math.sin(k * math.tau / 24)) for k in range(24)]
        for k in range(24):
            j = (k + 1) % 24
            b.face('marking', [(q[0], ground(*q) + 0.09, q[1]) for q in (ring[k], inn[k], inn[j], ring[j])], PAINT)
    for k in range(5):
        r0, r1 = 0.45 - k * 0.055, 0.45 - (k + 1) * 0.055
        s = lambda t: (x + 0.15 + t * 0.78, y + 6.2 - 0.05 * t * t, z + t * 0.2)
        limb(b, 'cloth', s(k), s(k + 1), r0, r1, '#ea5b1a' if k % 2 == 0 else '#f3f1ea', n)
        limb(b, 'cloth', s(k + 1), s(k), r1 * 0.98, r0 * 0.98, '#ea5b1a' if k % 2 == 0 else '#f3f1ea', n)
    if detail == 0:
        solid.box('collision', (x, y + 1.5, z), (0.3, 3, 0.3))


def tanks(b, solid, ground, detail):
    """The fuel depot's round white tanks behind a low wall, each with its stair and rail."""
    n = (32, 18, 9)[detail]
    for i, ring in enumerate(MORE['tanks']):
        x, z = (sum(p[k] for p in ring[:-1]) / (len(ring) - 1) for k in (0, 1))
        r = sum(math.dist(p, (x, z)) for p in ring[:-1]) / (len(ring) - 1)
        y = min(ground(x + r * math.cos(a), z + r * math.sin(a)) for a in range(6))
        top = 9.5 if r > 6 else 7.0
        lathe(b, 'render', x, z, [(r + 0.5, y - 0.5), (r + 0.5, y + 0.3), (r, y + 0.35)], n, '#b9b5aa')
        lathe(b, 'metal', x, z, [(r, y + 0.35), (r, y + top), (r + 0.08, y + top), (r + 0.08, y + top + 0.12), (0.01, y + top + r * 0.16)], n, '#eceeec')
        if detail < 2:
            for h in (2.4, 4.7, 7.0):
                if h < top:
                    lathe(b, 'metal', x, z, [(r + 0.005, y + h), (r + 0.03, y + h + 0.03), (r + 0.005, y + h + 0.06)], n, '#c4c8c6')
            steps = 22 if detail == 0 else 8
            for k in range(steps):
                t = (k + 0.5) / steps
                a = i + t * 2.4
                p = (x + (r + 0.45) * math.cos(a), y + 0.35 + (top - 0.35) * t, z + (r + 0.45) * math.sin(a))
                b.box('metal', p, (0.9, 0.05, 0.36), '#8f9599', -a)
                if k:
                    limb(b, 'metal', (last[0], last[1] + 1, last[2]), (p[0] + 0.4 * math.cos(a), p[1] + 1, p[2] + 0.4 * math.sin(a)), 0.03, 0.03, YELLOW, 4)
                last = (p[0] + 0.4 * math.cos(a), p[1], p[2] + 0.4 * math.sin(a))
            m = 20 if detail == 0 else 10
            for k in range(m):
                a, c = k * math.tau / m, (k + 1) * math.tau / m
                p, q = ((x + (r - 0.1) * math.cos(w), y + top + 1.05, z + (r - 0.1) * math.sin(w)) for w in (a, c))
                limb(b, 'metal', p, q, 0.025, 0.025, YELLOW, 4)
                limb(b, 'metal', (p[0], p[1] - 1.0, p[2]), p, 0.02, 0.02, YELLOW, 4)
        if detail == 0:
            for a in (0, math.pi / 4):
                solid.box('collision', (x, y + top / 2, z), (r * 1.8, top, r * 1.1), yaw=a)
                solid.box('collision', (x, y + top / 2, z), (r * 1.1, top, r * 1.8), yaw=a)


def blast(b, solid, ground, segments, detail):
    """Curved steel slats that throw a jet's breath upward, at the apron's south end."""
    a, c = (-764, -667.5), (-724, -651.5)
    d = math.dist(a, c)
    e = ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
    out = (-e[1], e[0]) if e[0] > 0 else (e[1], -e[0])
    if out[1] < 0:
        out = (-out[0], -out[1])
    prof = [(1.9, 0.2), (1.2, 0.75), (0.65, 1.4), (0.3, 2.15), (0.1, 3.0)]
    n = int(d / 2)
    for k in range(n):
        p, q = ((a[0] + e[0] * t, a[1] + e[1] * t) for t in (k * d / n, (k + 1) * d / n - 0.06))
        if min(clearance(p, segments), clearance(q, segments)) < 2:
            continue
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            f = [(w[0] - out[0] * r, ground(*w) + h, w[1] - out[1] * r) for w, r, h in ((p, r0, h0), (q, r0, h0), (q, r1, h1 - 0.12), (p, r1, h1 - 0.12))]
            b.face('metal', f, '#c9cdd0')
            b.face('metal', f[::-1], '#9a9fa3')
        if detail < 2:
            y = ground(*p)
            bar(b, 'metal', (p[0] + out[0] * 1.6, y, p[1] + out[1] * 1.6), (p[0], y + 2.9, p[1]), 0.1, 0.14, '#d8a51f', False)
            bar(b, 'metal', (p[0] - out[0] * 1.9, y + 0.1, p[1] - out[1] * 1.9), (p[0] + out[0] * 1.6, y + 0.1, p[1] + out[1] * 1.6), 0.1, 0.12, '#d8a51f', False)
        if detail == 0:
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            solid.box('collision', (m[0] - out[0] * 0.5, ground(*m) + 1.5, m[1] - out[1] * 0.5), (d / n, 3, 1.4), yaw=math.atan2(-e[1], e[0]))


def boundary(b, solid, ground, segments, detail):
    """The wire fence on the airport's own line, left out along the terminals, which are its wall there."""
    line = [tuple(p) for p in MORE['perimeter']]
    s = Site(None, None, None, (-830.1, -1114.6), math.atan2(157.6, -63.9), 0)
    front = [s.p(u, v) for u, v in ((-20, -110), (196, -110), (196, 60), (-20, 60))]
    halls = [[tuple(p) for p in CIVIC[n]] for n in ('domestic', 'hangar1', 'hangar2')]
    run = []
    def finish():
        if len(run) > 1:
            fence(b, solid, run, ground, segments, detail, 2.4, 6.0, 0.8)
        run.clear()
    for p, _ in [q for a, c in zip(line, line[1:]) for q in along([a, c], max(3.0, math.dist(a, c) / max(1, round(math.dist(a, c) / 12))), 0)]:
        shut = -1270 < p[0] < -95 and -2300 < p[1] < 940 and not inside(p, front) and all(near(p, h) > 9 and not inside(p, h) for h in halls)
        if shut:
            if not run or math.dist(run[-1], p) > 2:
                run.append(p)
        else:
            finish()
    finish()


def grounds(name):
    return clears(name)


def yards(name):
    return []


def clears(name):
    """What the town's ground and houses give way to."""
    # The runway's strip, and the grass between it and the taxiway: no trees there.
    rings = [strip(STRIP, 150), [spot(250, 0), spot(2250, 0), spot(2250, 128), spot(250, 128)], strip([tuple(q) for q in CIVIC['taxiF']], 50), *[[tuple(p) for p in CIVIC[k][:-1]] for k in APRONS]]
    rings += [ring[:-1] for ring in MORE['tanks']]
    tx, tz = TURNING
    rings.append([(tx - 60, tz - 110), (tx + 70, tz - 110), (tx + 70, tz + 20), (tx - 60, tz + 20)])
    return [[list(p) for p in ring] for ring in rings]


SITES = [('airfield', airfield, [-1275, -2310, -90, 945])]
