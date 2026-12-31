# The Golden Gate: the arch over the airport road just inside the Ring Road.
#
# Measured (OpenStreetMap ways 914566155 and 914566156, with heights): the outline, angle and level of its two roofs
# (eaves at 6 m, tops at 9 m). After the user's picture: clusters of orange-red pillars with dark feet and heads,
# brown tiered roofs with small finials, the cream arch with Buddha's eyes and the name in both scripts, the
# yellow spire with its hollow sides, green masts and white-railed kerbs.
# ESTIMATED: the arch's size. It is wider than in the picture (12.6 m between the pillars), because the game's two
# carriageways need the room, and the planted divider before it stands beside the road for the same reason.
import json, math
from airparts import WHITE, Spot, Yard, bar, limb, planter, stones, wide, write3
from common import DATA, Build, chance, clearance
from facade import Wall, clipped, tree
from parks import lathe

MORE = json.load(open(f'{DATA}/airport.json', encoding='utf8'))
RED, DARK, CREAM, BROWN, GOLD = '#ff6c2c', '#4a332c', '#f3e2b6', '#d99a78', '#ffd01f'


def middle(ring):
    return tuple(sum(p[i] for p in ring[:-1]) / (len(ring) - 1) for i in (0, 1))


NORTH, SOUTH = middle(MORE['gateNorth']), middle(MORE['gateSouth'])
# u runs from the north roof to the south one; v out toward the Ring Road.
TURN = math.atan2(SOUTH[1] - NORTH[1], SOUTH[0] - NORTH[0])
O = (-1094.0, -1230.55)
HALF = 6.3  # from the middle to the inner face of the pillars


def eyes(b, at, k, seed=0):
    """The Buddha's eyes, brows and curled nose; `at(along, up)` gives a place on the panel."""
    def shape(points, colour, lift):
        b.face('paint', [at(x * k, y * k, lift) for x, y in points], colour)
    for f in (-1, 1):
        lid = [(0.22 + 0.1 * i, 0.16 * math.sin(i / 8 * math.pi) ** 0.8 + 0.05 * i / 8) for i in range(9)]
        low = [(0.22 + 0.1 * i, -0.12 * math.sin(i / 8 * math.pi) + 0.05 * i / 8) for i in range(9)]
        def eye(grow, colour, lift):
            pts = [(f * (0.62 + (x - 0.62) * grow), 0.02 + (y - 0.02) * grow) for x, y in low + lid[::-1][1:-1]]
            shape(pts if f > 0 else pts[::-1], colour, lift)
        eye(1.22, '#23324f', 0.0)
        eye(1.0, '#f7f3e6', 0.006)
        shape([(f * 0.62 + 0.13 * math.cos(a * math.pi / 5), 0.05 + 0.13 * math.sin(a * math.pi / 5)) for a in range(10)], '#2c4f86', 0.012)
        shape([(f * 0.62 + 0.06 * math.cos(a * math.pi / 5), 0.05 + 0.06 * math.sin(a * math.pi / 5)) for a in range(10)], '#14161a', 0.016)
        up = [(0.12 + 0.11 * i, 0.32 + 0.14 * math.sin(i / 8 * math.pi)) for i in range(9)]
        for (x0, y0), (x1, y1) in zip(up, up[1:]):
            q = [(f * x0, y0 - 0.035), (f * x1, y1 - 0.035), (f * x1, y1 + 0.04), (f * x0, y0 + 0.04)]
            shape(q if f > 0 else q[::-1], '#23324f', 0.006)
    nose = [(0.0, 0.0), (0.05, -0.12), (0.0, -0.26), (-0.09, -0.3), (-0.13, -0.22), (-0.07, -0.17)]
    for (x0, y0), (x1, y1) in zip(nose, nose[1:]):
        d = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / d * 0.022, (x1 - x0) / d * 0.022
        shape([(x0 - nx, y0 - ny), (x1 - nx, y1 - ny), (x1 + nx, y1 + ny), (x0 + nx, y0 + ny)], '#a3211c', 0.006)
    shape([(0.045 * math.cos(a * math.pi / 4), 0.36 + 0.06 * math.sin(a * math.pi / 4)) for a in range(8)], '#a3211c', 0.006)


def pillar(s, u, v, detail):
    x, y, z = s.at(u, v)
    n = (18, 10, 6)[detail]
    r = 0.62
    lathe(s.b, 'render', x, z, [(r + 0.16, y - 0.8), (r + 0.16, y + 0.55), (r + 0.06, y + 0.7), (r + 0.06, y + 1.05), (r, y + 1.1)], n, DARK)
    lathe(s.b, 'paint', x, z, [(r, y + 1.1), (r, y + 4.75)], n, RED)
    lathe(s.b, 'render', x, z, [(r + 0.05, y + 4.75), (r + 0.05, y + 5.05), (r - 0.04, y + 5.1), (r - 0.04, y + 5.25), (r + 0.12, y + 5.35), (r + 0.12, y + 5.6), (r + 0.02, y + 5.65), (r + 0.3, y + 6.0)], n, DARK)
    if detail == 0:
        for h in (1.25, 4.6):
            lathe(s.b, 'render', x, z, [(r + 0.02, y + h - 0.05), (r + 0.05, y + h), (r + 0.02, y + h + 0.05)], n, '#d8431a')
        s.solid.box('collision', (x, y + 3, z), (1.3, 6.4, 1.3), yaw=-s.angle)


def tier(s, cu, hu, hv, y0, rise, inset, colour, detail, lip=0.34):
    """One slope of a brown roof, square in plan, with a deep painted edge."""
    a = [(cu - hu, hv), (cu + hu, hv), (cu + hu, -hv), (cu - hu, -hv)]
    c = [(cu - hu + inset, hv - inset), (cu + hu - inset, hv - inset), (cu + hu - inset, -hv + inset), (cu - hu + inset, -hv + inset)]
    for k in range(4):
        j = (k + 1) % 4
        long = math.dist(a[k], a[j])
        s.b.face('tiles', [s.at(*a[k], y0), s.at(*a[j], y0), s.at(*c[j], y0 + rise), s.at(*c[k], y0 + rise)], colour, uv=[(0, 0), (long / 3, 0), ((long - inset) / 3, inset / 3), (inset / 3, inset / 3)])
        s.b.face('wood', [s.at(*a[k], y0 - lip), s.at(*a[j], y0 - lip), s.at(*a[j], y0), s.at(*a[k], y0)], '#a5624a')
        s.b.face('paint', [s.at(a[k][0], a[k][1], y0 - lip - 0.08), s.at(a[j][0], a[j][1], y0 - lip - 0.08), s.at(*a[j], y0 - lip), s.at(*a[k], y0 - lip)], '#d9a441')
    s.slab('wood', cu - hu, cu + hu, -hv, hv, y0 - lip - 0.08, '#a8785a', down=True)
    if detail < 2:
        n = (11, 5)[detail]
        for k in range(n):
            u = cu - hu + 2 * hu * (k + 0.5) / n
            s.bx('wood', u - 0.07, u + 0.07, -hv + 0.05, hv - 0.05, y0 - lip - 0.26, y0 - lip - 0.08, '#7d4a34')


def finial(s, u, y0, detail):
    x, y, z = s.at(u, 0, y0)
    lathe(s.b, 'metal', x, z, [(0.62, y), (0.7, y + 0.16), (0.4, y + 0.28), (0.56, y + 0.55), (0.6, y + 0.8), (0.4, y + 1.05), (0.24, y + 1.12), (0.3, y + 1.26), (0.12, y + 1.45), (0.14, y + 1.6), (0.02, y + 2.1)], (14, 8, 5)[detail], '#5a4630')


def arch(s, detail):
    """The cream panel: a flat arch below, sloping shoulders, and the spire on top."""
    b = s.b
    n = (18, 10, 6)[detail]
    deep = 1.5
    W = HALF + 1.0
    under = [(-W + 2 * W * k / n) for k in range(n + 1)]
    low = lambda u: 4.95 + 1.45 * math.sqrt(max(0.0, 1 - (u / W) ** 2))
    SHOULDER = [(-W, 6.75), (-W + 1.5, 7.75), (-2.75, 10.6), (2.75, 10.6), (W - 1.5, 7.75), (W, 6.75)]
    def high(u):
        for (u0, h0), (u1, h1) in zip(SHOULDER, SHOULDER[1:]):
            if u0 <= u <= u1:
                return h0 + (h1 - h0) * (u - u0) / (u1 - u0)
        return 6.75
    cols = sorted({*under, *(p[0] for p in SHOULDER)})
    for f in (1, -1):
        for u0, u1 in zip(cols, cols[1:]):
            q = [(u0, low(u0)), (u1, low(u1)), (u1, high(u1)), (u0, high(u0))]
            pts = [s.at(u, f * deep, h) for u, h in (q if f > 0 else q[::-1])]
            b.face('paint', pts, CREAM, uv=[(u / 3, h / 3) for u, h in (q if f > 0 else q[::-1])])
    for u0, u1 in zip(cols, cols[1:]):
        b.face('render', [s.at(u0, -deep, low(u0)), s.at(u1, -deep, low(u1)), s.at(u1, deep, low(u1)), s.at(u0, deep, low(u0))], '#d9c49b')
        b.face('paint', [s.at(u0, deep, high(u0)), s.at(u1, deep, high(u1)), s.at(u1, -deep, high(u1)), s.at(u0, -deep, high(u0))], CREAM)
    for u in (-W, W):
        s.bx('paint', u - 0.02, u + 0.02, -deep, deep, low(W), high(W), CREAM)
    if detail < 2:
        # Joints of the stone cladding, the raised edge of the arch, the name and the eyes.
        for f in (1, -1):
            for h in [5.4 + 0.62 * k for k in range(9)]:
                run = [u for u in [(-W + 2 * W * k / 80) for k in range(81)] if low(u) < h < high(u)]
                for side in ((-1, 1) if h < 6.4 else (0,)):
                    r = [u for u in run if side == 0 or u * side > 0]
                    if len(r) > 1:
                        w = s.wall(min(r), max(r), f * deep, f)
                        w.quad('paint', 0, w.length, h, h + 0.022, 0.006, '#b79f76')
            if detail == 0:
                for k in range(-10, 11):
                    u = k * 0.7
                    s.bx('paint', u - 0.011, u + 0.011, f * deep - 0.006, f * deep + 0.006, low(u), high(u), '#b79f76', skip=('top', 'bottom'))
            for u0, u1 in zip(under, under[1:]):
                bar(b, 'render', s.at(u0, f * (deep + 0.03), low(u0) + 0.12), s.at(u1, f * (deep + 0.03), low(u1) + 0.12), 0.16, 0.26, '#a8553a', False)
            for (u0, h0), (u1, h1) in zip(SHOULDER, SHOULDER[1:]):
                bar(b, 'render', s.at(u0, f * deep, h0), s.at(u1, f * deep, h1), 0.3, 0.16, '#d8b67e', False)
            w = s.wall(-6, 6, f * deep, f)
            w.write('airport', 6, 7.62, 0.42, 0.03, '#5c3614')
            w.write('airportNe', 6, 6.62, 0.72, 0.03, '#5c3614')
            face = lambda x, y, lift: w.at(6 + x, 9.0 + y, 0.03 + lift)
            eyes(b, face, 1.75)
    # The spire: square, its sides curving in to a point.
    prof = [(2.45, 10.55), (2.45, 10.95), (2.1, 11.2), (1.72, 11.75), (1.28, 12.6), (0.92, 13.5), (0.6, 14.5), (0.32, 15.5), (0.06, 16.6)]
    if detail == 2:
        prof = prof[::2]
    square = lambda r, h: [s.at(u, v * 0.62, h) for u, v in ((-r, r), (r, r), (r, -r), (-r, -r))]
    for i, ((r0, h0), (r1, h1)) in enumerate(zip(prof, prof[1:])):
        a, c = square(r0, h0), square(r1, h1)
        for k in range(4):
            j = (k + 1) % 4
            b.face('paint', [a[k], a[j], c[j], c[k]], GOLD if i else '#f0b41c')
    if detail == 0:
        for r, h in ((1.75, 11.75), (0.95, 13.5)):
            q = square(r, h)
            for k in range(4):
                bar(b, 'render', q[k], q[(k + 1) % 4], 0.14, 0.12, '#e0a51a', False)
    x, y, z = s.at(0, 0, 16.5)
    lathe(b, 'gilt', x, z, [(0.05, y), (0.16, y + 0.16), (0.05, y + 0.32), (0.02, y + 0.9)], 8, '#d6a743')


def gate(detail, ground, solid, data, world, lists):
    b = Build()
    segments = world.near((-1150, -1290, -990, -1170), 10)
    s = Yard(b, solid, ground, O, TURN, detail, ground(*O))
    arch(s, detail)
    for f in (-1, 1):
        cu = f * (HALF + 4.6)
        for u in (HALF + 0.75, HALF + 2.15):
            for v in (2.3, -2.3):
                pillar(s, f * u, v, detail)
        # The plinth they share, and the beam from the pillars to the outer posts.
        s.bx('brick', *sorted((f * (HALF + 0.05), f * (HALF + 9.0))), -3.3, 3.3, -0.8, 0.28, WHITE, skip=('bottom',), hard=True)
        for v in (2.3, -2.3):
            s.bx('wood', *sorted((f * (HALF + 0.1), f * (HALF + 9.0))), v - 0.25, v + 0.25, 5.35, 5.75, '#6b3a28')
            x, y, z = s.at(f * (HALF + 8.2), v, 0.2)
            b.tube('render', (x, y, z), 0.3, 0.27, 5.3, (12, 8, 5)[detail], DARK)
            if detail == 0:
                solid.box('collision', (x, y + 2.5, z), (0.6, 5, 0.6))
        tier(s, cu, 5.3, 5.7, 6.35, 1.05, 2.6, BROWN, detail)
        s.bx('wood', cu - 2.3, cu + 2.3, -2.7, 2.7, 7.3, 7.9, '#6b3a28')
        tier(s, cu, 3.2, 3.6, 8.1, 0.95, 2.4, BROWN, detail, 0.24)
        finial(s, cu, 9.0, detail)
        if detail < 2:
            for k in range(6):
                u = cu - 2.0 + k * 0.8
                for v, g in ((2.72, 1), (-2.72, -1)):
                    s.bx('gilt', u - 0.22, u + 0.22, v - 0.02, v + 0.02, 7.4, 7.8, '#c9a24a')
    dressing(s, ground, segments, lists)
    return b


def dressing(s, ground, segments, lists):
    """Green masts behind a white and brown rail on both sides of the road, planted beds, the hoarding."""
    b, solid, detail = s.b, s.solid, s.detail
    for f in (1, -1):
        last = None
        for k in range(44):
            v = 15.0 - k * 1.5
            if abs(v) < 8.6:
                last = None
                continue
            # The first spot beside the road at this distance from the gate.
            u = next((f * (3 + 0.25 * i) for i in range(60) if clearance(s.p(f * (3 + 0.25 * i), v), segments) > 1.0), None)
            if u is None or abs(u) > 16:
                last = None
                continue
            p = s.p(u, v)
            y = ground(*p)
            b.box('render', (p[0], y + 0.42, p[1]), (0.34, 1.0, 0.34), '#f3f1ea', -TURN, skip=('bottom',))
            if last and clearance(((p[0] + last[0]) / 2, (p[1] + last[1]) / 2), segments) > 0.6:
                y0 = ground(*last)
                for h, w in ((0.35, 0.16), (0.72, 0.16)):
                    bar(b, 'paint', (last[0], y0 + h, last[1]), (p[0], y + h, p[1]), 0.1, w, '#eeeae0', False)
                if detail == 0:
                    m = ((p[0] + last[0]) / 2, (p[1] + last[1]) / 2)
                    solid.box('collision', (m[0], (y + y0) / 2 + 0.45, m[1]), (math.dist(p, last), 0.9, 0.2), yaw=math.atan2(-(p[1] - last[1]), p[0] - last[0]))
            last = p
            if k % 3 == 0:
                q = s.p(u + f * 0.7, v)
                if clearance(q, segments) > 1.0:
                    h = ground(*q)
                    limb(b, 'paint', (q[0], h - 0.1, q[1]), (q[0] + s.c * f * 0.25, h + 6.6, q[1] + s.s * f * 0.25), 0.13, 0.1, '#2f9d78', (10, 6, 4)[detail])
                    if detail == 0:
                        limb(b, 'metal', (q[0] + s.c * f * 0.25, h + 6.6, q[1] + s.s * f * 0.25), (q[0] + s.c * f * 0.3, h + 7.6, q[1] + s.s * f * 0.3), 0.03, 0.015, '#9aa0a3', 4)
                        solid.box('collision', (q[0], h + 1.5, q[1]), (0.3, 3, 0.3))
            if detail < 2 and k % 2:
                q = s.p(u + f * (1.9 + 0.5 * chance(k, f)), v)
                r = 0.55 + 0.3 * chance(k, 3, f)
                if clearance(q, segments) > r + 0.8:
                    if k % 4 == 1:
                        tree(s, lists, *q, 0.8 + r * 0.6, True)
                    else:
                        clipped(b, q[0], ground(*q) + r * 0.75, q[1], r, detail, ('#a3a02c', '#36552b', '#8c9430')[k % 3], 0.9, k)
    for u, v in ((-21, -9), (-23, 3), (21, -10), (23, 2), (-20, -20), (20, -21), (-27, -3), (27, -4)):
        p = s.p(u, v)
        if clearance(p, segments) > 2.5:
            tree(s, lists, *p, 1.25)
    if detail < 2:
        # The bed with its white stones and name wall, and an advertisement of a made-up firm.
        for u, v in ((-13.5, 12.0), (13.5, 11.0), (-14.5, -13.0), (14.0, -13.0)):
            p = s.p(u, v)
            if clearance(p, segments) < 3.4:
                continue
            q = Spot(s, (p[0], ground(*p), p[1]), -TURN)
            q.bx('brick', 0, 0, 0, 5.0, 0.55, 2.4, WHITE, skip=('bottom',))
            q.bx('stone', 0, 0.55, 0, 5.2, 0.08, 2.6, '#e4dccb')
            q.hard(0, 0, 0, 5, 0.6, 2.4)
            for k in range(5):
                c = q.pt(-1.9 + k * 0.95, 0.9, 0.1 * (k % 3 - 1))
                clipped(b, c[0], c[1], c[2], 0.5 + 0.15 * chance(k, u), detail, ('#8c9430', '#36552b')[k % 2], 0.9, k + int(v))
            stones(b, p[0], p[1], 3.1, ground, detail, 30)
        p = s.p(15.0, 7.5)
        if clearance(p, segments) > 1.0:
            q = Spot(s, (p[0], ground(*p), p[1]), -TURN)
            q.bx('metal', 0, 0, 0, 0.18, 6.0, 0.18, '#9ba1a5')
            q.bx('panel', 0, 6.0, 0, 3.0, 1.9, 0.2, '#f4f4f0')
            q.write('welcomeNe', 0, 7.1, 0.11, 0.4, '#a3211c')
            q.write('welcomeNepal', 0, 6.4, 0.11, 2.6 / wide('welcomeNepal', 1), '#1f4f9c')
            q.hard(0, 0, 0, 0.3, 6, 0.3)


def ring(u0, u1, v0, v1):
    c, s = math.cos(TURN), math.sin(TURN)
    return [[round(O[0] + u * c - v * s, 2), round(O[1] + u * s + v * c, 2)] for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]


def clears(name):
    return [ring(-17.5, -5.0, -7, 7), ring(5.0, 17.5, -7, 7), ring(-17.5, -11, 7, 14.5), ring(11, 17.5, 7, 14.5), ring(-18, -11, -16, -7), ring(11, 18, -16, -7)]


def grounds(name):
    return [ring(-34, 34, -46, 48)]


def yards(name):
    return [ring(-19, 19, -26, 17)]


SITES = [('airport-gate', gate, [-1125, -1262, -1055, -1195])]
