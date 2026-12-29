# Tribhuvan International Airport: the terminals with their offices and control tower, and the airfield.
#
# Measured: every outline, the runway's line and its 45 m width, from OpenStreetMap; roof heights from
# the Google Open Buildings 2.5D survey (2023, CC BY 4.0), to about a metre.
# ESTIMATED from photos (CREDITS.md): windows, the brick lattice's spacing, the drop-off canopy's curve,
# the control tower's height and shape, colours. The domestic terminal's front and the hangars are
# plain: no open photo shows them. The aircraft are of no real airline, and where they stand is invented.
import json, math
from common import DATA, Build, clearance
import facade
from facade import Site, Wall, cornice, flag, lawn, outline, row
from parks import lathe

CIVIC = json.load(open(f'{DATA}/civic.json'))
BRICK, DARK_BRICK, CONCRETE, WHITE = '#dcd4c4', '#a4988a', '#b9b6ae', '#eef0f0'
O, TURN = (-830.1, -1114.6), math.atan2(157.6, -63.9)


def bands(w, floors, step, detail, high=1.5, sill=1.2):
    """Long strips of dark windows between brick piers."""
    for f in range(floors):
        row(w, f * step + sill, 4.2, high, 5.4, detail, DARK_BRICK, edge=1.2, frame='#3b3a38', mat='brick', band='#54504c')


def lattice(s, y):
    """The sloping front: terracotta beams with slanting ties, over a dark slope."""
    b, detail = s.b, s.detail
    foot, head, front, back = 7.4, 17.0, -1.0, -32.0
    U0, U1 = 1.0, 169.0
    def at(u, t, lift=0.0):
        x, z = s.p(u, front + (back - front) * t)
        return (x, y + foot + (head - foot) * t + lift, z)
    b.face('paint', [at(U1, 0), at(U0, 0), at(U0, 1), at(U1, 1)], '#4a332a')
    rows = 9
    def bar(p0, p1, wide, high, colour):
        """A beam lying on the slope from one (u, t) to another; `wide` in the slope's t."""
        (u0, t0), (u1, t1) = p0, p1
        lo = [at(u0, t0, high), at(u1, t1, high), at(u1, t1 + wide, high), at(u0, t0 + wide, high)]
        base = [at(u0, t0), at(u1, t1), at(u1, t1 + wide), at(u0, t0 + wide)]
        if u0 < u1:
            lo, base = [lo[1], lo[0], lo[3], lo[2]], [base[1], base[0], base[3], base[2]]
        b.face('brick', lo, colour)
        b.face('brick', [base[0], base[1], lo[1], lo[0]], colour)
        b.face('brick', [base[2], base[3], lo[3], lo[2]], colour)
    if detail < 2:
        for r in range(rows + 1):
            bar((U0, r / rows * 0.97), (U1, r / rows * 0.97), 0.03, 0.75, BRICK)
    if detail == 0:
        for r in range(rows):
            t0, t1 = r / rows * 0.97 + 0.03, (r + 1) / rows * 0.97
            for k in range(int((U1 - U0) / 5.6)):
                u = U0 + 1.5 + k * 5.6 + (r % 2) * 2.8
                a, c = at(u, t0, 0.55), at(u + 1.6, t1, 0.55)
                a2, c2 = at(u + 0.7, t0, 0.55), at(u + 2.3, t1, 0.55)
                b.face('brick', [a2, a, c, c2], BRICK)
                b.face('brick', [at(u + 0.7, t0), a2, c2, at(u + 2.3, t1)], DARK_BRICK)
                b.face('brick', [a, at(u, t0), at(u + 1.6, t1), c], DARK_BRICK)
    # The flat top behind it, the back, and the two ends.
    top = [s.p(U0, back), s.p(U1, back), s.p(U1, -62), s.p(U0, -62)]
    b.face('concrete', [(x, y + head, z) for x, z in top], CONCRETE)
    Wall(b, s.p(U1, -62), s.p(U0, -62), y).quad('brick', 0, U1 - U0, 6, head, 0, BRICK)
    for u, flip in ((U0, False), (U1, True)):
        f = [s.p(u, front), s.p(u, back), s.p(u, -62)]
        side = [(f[2][0], y + 5, f[2][1]), (f[0][0], y + 5, f[0][1]), (f[0][0], y + foot, f[0][1]), (f[1][0], y + head, f[1][1]), (f[2][0], y + head, f[2][1])]
        b.face('brick', side[::-1] if flip else side, BRICK)
    # The name stands along the top.
    w = Wall(b, s.p(U0, back - 1), s.p(U1, back - 1), y + head)
    if w.n[0] > 0:
        w = Wall(b, s.p(U1, back - 1), s.p(U0, back - 1), y + head)
    w.write('airport', w.length * 0.5, 0.5, 2.3, 0.1, '#f2f2ee')
    w.write('airportNe', w.length * 0.5, 3.2, 2.8, 0.1, '#f2f2ee')


def control_tower(b, solid, ground, x, z, detail):
    y = ground(x, z)
    n = (12, 8, 8)[detail]
    b.box('concrete', (x, y + 10.2, z), (4.4, 21.4, 4.4), CONCRETE, 0.38, skip=('bottom',))
    if detail < 2:
        for a in range(4):
            q = 0.38 + a * math.pi / 2
            for h in range(5):
                b.box('glass', (x + math.sin(q) * 2.22, y + 5 + h * 3.4, z + math.cos(q) * 2.22), (0.9, 1.7, 0.1), WHITE, q)
    lathe(b, 'concrete', x, z, [(2.4, y + 19.5), (4.0, y + 21.4), (4.6, y + 21.5), (4.6, y + 22.5), (3.6, y + 22.6)], n, '#d2d0ca')
    lathe(b, 'glass', x, z, [(3.4, y + 22.6), (4.3, y + 25.6)], n, WHITE)
    lathe(b, 'render', x, z, [(4.3, y + 25.6), (4.9, y + 25.7), (4.9, y + 26.3), (3.0, y + 26.9), (0.2, y + 27.1)], n, WHITE)
    if detail == 0:
        for k in range(n):
            a = k * math.tau / n
            lean = [(x + math.cos(a) * r, h, z + math.sin(a) * r) for r, h in ((3.45, y + 22.6), (4.35, y + 25.6))]
            t = (-math.sin(a) * 0.09, math.cos(a) * 0.09)
            f = [(lean[0][0] - t[0], lean[0][1], lean[0][2] - t[1]), (lean[0][0] + t[0], lean[0][1], lean[0][2] + t[1]), (lean[1][0] + t[0], lean[1][1], lean[1][2] + t[1]), (lean[1][0] - t[0], lean[1][1], lean[1][2] - t[1])]
            b.face('paint', f, WHITE)
            b.face('paint', f[::-1], WHITE)
            b.tube('metal', (x + math.cos(a) * 4.5, y + 22.5, z + math.sin(a) * 4.5), 0.05, 0.05, 1.1, 5, '#e8e8e4')
        for k in range(7):
            a = k * 0.9
            b.tube('metal', (x + math.cos(a) * 3, y + 26.4, z + math.sin(a) * 3), 0.05, 0.02, 2.4 + (k % 3), 5, '#c9ccd0')
        solid.box('collision', (x, y + 5, z), (4.4, 11, 4.4), yaw=0.38)


def terminal(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, O, TURN, detail)
    segments = world.near((-1010, -1420, -480, -860), 10)
    # The front hall stands level with the forecourt; the airside, 4 m up the slope, has a floor of its own.
    # The outline's pieces, squared to its own axes.
    y = max(ground(*s.p(u, 1)) for u in range(0, 183, 10)) + 0.15
    air = max(ground(*s.p(u, -95)) for u in range(-10, 130, 10)) + 0.15
    halls = [(0, 182.3, -60, 0, y, 7.4)] + [(*r, air, 7.4) for r in (
        (-14.6, 0, -53.9, -36.5), (-12.5, 59.4, -102.2, -60), (59.4, 78.9, -94.9, -60), (78.9, 115, -69, -60), (115, 134.5, -95.3, -60),
        (134.5, 186.6, -76.4 + 8, -60), (182.3, 186.6, -60, -12.6), (186.6, 196.8, -49.4, -32))]
    for i, (u0, u1, v0, v1, base, high) in enumerate(halls):
        walls, _ = s.block(u0, u1, v0, v1, high, 'brick', BRICK, base)
        for w in walls:
            w.quad('brick', 0, w.length, -9, 0, 0, DARK_BRICK)
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), base).quad('collision', 0, w.length, -9, 0, 0, BRICK)
            if w.length > 6:
                bands(w, 1, 5, detail, 2.6, 1.0)
            w.slab('brick', -0.1, w.length + 0.1, 6.6, 7.6, 0.18, DARK_BRICK)
    lattice(s, y)
    # The drop-off canopy: black sheeting bent down over white ribs.
    curve = [(-0.5, 5.7), (4, 6.1), (9, 5.9), (13.5, 5.1), (17, 4.0), (19, 3.1)]
    for (v0, h0), (v1, h1) in zip(curve, curve[1:]):
        for k in range(20):
            u0, u1 = k * 8.15, (k + 1) * 8.15
            f = [(*s.p(u0, v0), h0), (*s.p(u0, v1), h1), (*s.p(u1, v1), h1), (*s.p(u1, v0), h0)]
            top = [(x, y + h, z) for x, z, h in f]
            n = 'cloth'
            b.face(n, top[::-1], '#33363a')
            b.face(n, [(x, q - 0.06, z) for x, q, z in top], '#3a3d42')
            if detail == 0:
                rib = [(*s.p(u0 + d, v), h) for v, h, d in ((v0, h0, 0), (v1, h1, 0), (v1, h1, 0.22), (v0, h0, 0.22))]
                q = [(x, y + h + 0.05, z) for x, z, h in rib]
                b.face('paint', q[::-1], '#e6e6e2')
                b.face('paint', [(x, h - 0.16, z) for x, h, z in q], '#e6e6e2')
    if detail < 2:
        for k in range(21):
            x, z = s.p(k * 8.15 + (0.3 if k == 0 else 0), 13.2)
            if clearance((x, z), segments) < 0.5:
                continue
            h = ground(x, z)
            b.tube('metal', (x, h, z), 0.16, 0.16, y + 5.1 - h, 8, '#e6e6e2')
            if detail == 0:
                solid.box('collision', (x, h + 1.5, z), (0.34, 3, 0.34))
    # The office blocks beside it: three floors of brick, with a corner tower to the north.
    for u0, u1, v0, v1, high in ((-61.4, -25.7, -25.7, -10.2, 11.6), (-104.1, -67.6, -25.9, -10.1, 11.8), (-67.6, -61.4, -24.9, -15.9, 11.0)):
        walls, h = s.block(u0, u1, v0, v1, high, 'brick', BRICK)
        for w in walls:
            if w.length > 10:
                bands(w, 3, 3.7, detail)
            w.slab('brick', -0.1, w.length + 0.1, high - 0.3, high + 0.5, 0.15, BRICK, -0.3)
    walls, h = s.block(-106.0, -96.5, -24.1, -9.2, 15.2, 'brick', BRICK)
    for w in walls:
        for f in range(4):
            w.quad('glass', w.length * 0.3, w.length * 0.7, 2.2 + f * 3.5, 3.0 + f * 3.5, 0.03, WHITE)
    s.block(-103, -99.5, -18.5, -14.5, 1.6, 'glass', WHITE, h + 15.2, hard=False)
    s.hip(-103, -99.5, -18.5, -14.5, h + 16.9, 0.9, 1.1, '#b5483a')
    control_tower(b, solid, ground, *s.p(-35.1, -27.0), detail)
    walls, _ = s.raised(outline(CIVIC['officesEast']), 7.6, 'brick', BRICK)
    for w in walls:
        if w.length > 8:
            bands(w, 2, 3.7, detail)
    # Arrivals from the aircraft, and the hall at the south end.
    walls, _ = s.raised(outline(CIVIC['arrivals']), 4.2, 'brick', BRICK)
    for w in walls:
        if w.length > 6:
            bands(w, 1, 4, detail, 1.8, 0.9)
        if detail == 0:
            w.slab('paint', -0.2, w.length + 0.2, 3.8, 4.4, 0.6, '#33527c')
    best = max(walls, key=lambda w: w.n[0] * 10 + w.length)
    best.slab('paint', best.length / 2 - 4, best.length / 2 + 4, 3.2, 5.2, 0.9, '#d8dadb')
    best.write('arrival', best.length / 2, 3.8, 0.9, 0.95, '#8d2b26')
    walls, _ = s.raised(outline(CIVIC['southHall']), 8.0, 'brick', BRICK)
    for w in walls:
        if w.length > 12:
            bands(w, 2, 3.8, detail)

    # ---- the domestic terminal and the hangars
    walls, h = s.raised(outline(CIVIC['domestic']), 8.6, 'render', '#d8d4c8')
    for w in walls:
        if w.length > 5:
            w.quad('glass', 0.6, w.length - 0.6, 0.6, 4.2, 0.04, WHITE)
            if detail == 0:
                for k in range(int(w.length / 2.4) + 1):
                    w.slab('paint', min(w.length - 0.7, 0.6 + k * 2.4), min(w.length - 0.55, 0.75 + k * 2.4), 0.6, 4.2, 0.1, '#e9ebeb')
        w.slab('render', -0.3, w.length + 0.3, 4.5, 5.3, 0.6 if w.length > 5 else 0.2, '#2f5f8f')
        w.slab('render', -0.1, w.length + 0.1, 8.1, 9.0, 0.3, '#c2beb3', -0.3)
    # The name faces the way in, on the front that looks west over it.
    best = max(walls, key=lambda w: w.length - math.dist(w.at(w.length / 2, 0)[::2], (-620.0, -1381.0)) * 3)
    best.write('domestic', best.length / 2, 6.2, 0.9 if best.length < 18 else 1.2, 0.1, '#1f3f66')
    for corners in ([(-647.2, -1498.5), (-586.4, -1519.2), (-570.6, -1470.4), (-630.5, -1450.2)], [(-608.8, -1450.7), (-568.8, -1463.6), (-556.4, -1425.4), (-596.4, -1412.6)]):
        corners = outline(corners)
        walls, h = s.raised(corners, 8.2, 'metal', '#8fa3ae', cap=False)
        long = max(range(4), key=lambda k: walls[k].length)
        a, c, d, e = (corners[(long + k) % 4] for k in range(4))
        m0, m1 = ((c[0] + d[0]) / 2, (c[1] + d[1]) / 2), ((e[0] + a[0]) / 2, (e[1] + a[1]) / 2)
        lift = lambda q, k: (q[0], h + k, q[1])
        b.face('metal', [lift(a, 8.2), lift(c, 8.2), lift(m0, 11.6), lift(m1, 11.6)], '#a9b7bf')
        b.face('metal', [lift(d, 8.2), lift(e, 8.2), lift(m1, 11.6), lift(m0, 11.6)], '#a9b7bf')
        b.face('metal', [lift(c, 8.2), lift(d, 8.2), lift(m0, 11.6)], '#8fa3ae')
        b.face('metal', [lift(e, 8.2), lift(a, 8.2), lift(m1, 11.6)], '#8fa3ae')
        for w in (walls[(long + 1) % 4], walls[(long + 3) % 4]):
            w.quad('metal', 3, w.length - 3, 0, 7.2, 0.06, '#5d6d77')
            if detail == 0:
                for k in range(int((w.length - 6) / 3)):
                    w.slab('metal', 3 + k * 3, 3.15 + k * 3, 0, 7.2, 0.14, '#74848e')

    # ---- the garden before the terminal: clipped bushes and coloured banners
    lawn(b, [s.p(-20, 28), s.p(168, 28), s.p(168, 58), s.p(-20, 58)], ground, segments, clearance, detail)
    lawn(b, [s.p(-190, 0), s.p(-60, 0), s.p(-60, 46), s.p(-190, 46)], ground, segments, clearance, detail)
    if detail < 2:
        for k in range(16):
            x, z = s.p(8 + k * 10, 34)
            if clearance((x, z), segments) < 1.2:
                continue
            h = ground(x, z)
            if k % 3 == 0:
                b.tube('metal', (x, h, z), 0.07, 0.05, 8, 6, '#d8dadc')
                f = [(x + 0.08, h + 4.6, z), (x + 1.2, h + 4.4, z + 0.3), (x + 1.0, h + 7.6, z + 0.2), (x + 0.08, h + 7.8, z)]
                b.face('cloth', f, ('#e07b22', '#c8102e', '#2f6fb5', '#2f8f5a')[(k // 3) % 4])
            elif detail == 0:
                lists['shrubs'].append([round(x, 1), round(z, 1), 1.0])
    p = s.p(85, -44)
    flag(b, p[0], p[1], y + 17, 9, detail)
    return b


# ---------------------------------------------------------------- the airfield
def cut(poly, axis, limit, keep):
    """The part of a polygon on one side of a line across x (0) or z (1)."""
    out = []
    for a, c in zip(poly, poly[1:] + poly[:1]):
        ia, ic = (a[axis] - limit) * keep >= 0, (c[axis] - limit) * keep >= 0
        if ia:
            out.append(a)
        if ia != ic:
            t = (limit - a[axis]) / (c[axis] - a[axis])
            out.append(tuple(a[i] + (c[i] - a[i]) * t for i in (0, 1)))
    return out


def pave(b, mat, ring, ground, lift, colour, cell):
    """An outline laid on the ground in cells, following its slope, with true edges."""
    ring = outline(ring)
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    for i in range(math.floor(min(xs) / cell), math.ceil(max(xs) / cell)):
        strip = cut(cut(ring, 0, i * cell, 1), 0, (i + 1) * cell, -1)
        if len(strip) < 3:
            continue
        for j in range(math.floor(min(p[1] for p in strip) / cell), math.ceil(max(p[1] for p in strip) / cell)):
            q = cut(cut(strip, 1, j * cell, 1), 1, (j + 1) * cell, -1)
            clean = [p for k, p in enumerate(q) if math.dist(p, q[k - 1]) > 0.01]
            if len(clean) >= 3 and abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(clean, clean[1:] + clean[:1]))) > 0.02:
                b.face(mat, [(x, ground(x, z) + lift, z) for x, z in clean], colour, uv=[(x / 4, -z / 4) for x, z in clean])


def strip(line, wide):
    """The outline of a line drawn `wide` metres broad."""
    left, right = [], []
    for k, p in enumerate(line):
        a, c = line[max(0, k - 1)], line[min(len(line) - 1, k + 1)]
        d = math.dist(a, c)
        n = (-(c[1] - a[1]) / d * wide / 2, (c[0] - a[0]) / d * wide / 2)
        left.append((p[0] + n[0], p[1] + n[1]))
        right.append((p[0] - n[0], p[1] - n[1]))
    return left + right[::-1]


NORTH, SOUTH_END = tuple(CIVIC['runwayNorth'][0]), tuple(CIVIC['runwaySouth'][-1])
STRIP = [NORTH, SOUTH_END]


def aircraft(b, solid, ground, x, z, heading, size, detail, stripe, prop=False):
    """An airliner of no particular airline, nose toward `heading`."""
    c, s = math.cos(heading), math.sin(heading)
    y = ground(x, z)
    def at(f, side, up):
        return (x + (c * f - s * side) * size, y + up * size, z + (s * f + c * side) * size)
    n = (14, 8, 5)[detail]
    # Along the body: how far forward, how thick, how high its middle.
    body = [(17.5, 0.05, 3.0), (17.0, 0.7, 3.05), (15.5, 1.35, 3.25), (13, 1.85, 3.45), (10, 1.98, 3.5), (-8, 1.98, 3.5), (-13, 1.5, 3.9), (-17, 0.7, 4.5), (-18.5, 0.15, 4.8)]
    rings = [[at(f, r * math.cos(k * math.tau / n), h + r * math.sin(k * math.tau / n)) for k in range(n)] for f, r, h in body]
    for p, q in zip(rings, rings[1:]):
        for k in range(n):
            j = (k + 1) % n
            low = math.sin((k + 0.5) * math.tau / n) < -0.45
            b.face('paint', [p[j], q[j], q[k], p[k]], '#c3c8cc' if low else '#f3f4f4')
    def plate(points, thick, colour):
        top = [at(f, v, h + thick) for f, v, h in points]
        under = [at(f, v, h) for f, v, h in points]
        for f in (top, top[::-1], under, under[::-1]):
            b.face('paint', f, colour)
        for k in range(len(top)):
            j = (k + 1) % len(top)
            b.face('paint', [under[k], under[j], top[j], top[k]], colour)
            b.face('paint', [top[k], top[j], under[j], under[k]], colour)
    high = 5.2 if prop else 2.6
    for v in (-1, 1):
        sweep = 1.0 if prop else 6.0
        plate([(3.0, 1.5 * v, high), (3.0 - sweep, 17 * v, high + (0.1 if prop else 1.3)), (1.4 - sweep, 17 * v, high + (0.1 if prop else 1.3)), (-2.6, 1.5 * v, high)], 0.22, '#d5d9dc')
        plate([(-14.5, 0.4 * v, 9.6 if prop else 4.9), (-16.6, 6.2 * v, 9.6 if prop else 5.2), (-17.8, 6.2 * v, 9.6 if prop else 5.2), (-17.6, 0.4 * v, 9.6 if prop else 4.9)], 0.14, '#d5d9dc')
        f0, v0, h0 = (3.6, 4.6 * v, high - 0.45) if prop else (3.2, 5.8 * v, high - 0.7)
        pod = [[at(f0 + f, v0 + r * math.cos(k * math.tau / 8), h0 + r * math.sin(k * math.tau / 8)) for k in range(8)] for f, r in ((0.9, 0.2), (0.7, 0.85), (-2.4, 0.8), (-3.6, 0.35))]
        for p, q in zip(pod, pod[1:]):
            for k in range(8):
                j = (k + 1) % 8
                b.face('paint', [p[j], q[j], q[k], p[k]], stripe if not prop else '#e8eaea')
        if prop and detail < 2:
            for k in range(6):
                a = k * math.tau / 6
                t = (math.cos(a) * 1.9, math.sin(a) * 1.9)
                f = [at(f0 + 1, v0, h0), at(f0 + 1, v0 + t[0] - t[1] * 0.08, h0 + t[1] + t[0] * 0.08), at(f0 + 1, v0 + t[0] + t[1] * 0.08, h0 + t[1] - t[0] * 0.08)]
                b.face('metal', f, '#33363a')
                b.face('metal', f[::-1], '#33363a')
        # The cabin windows and a stripe under them.
        if detail < 2:
            g = lambda f, h: at(f, v * 2.0, h)
            for q in ([g(11, 3.05), g(-9, 3.05), g(-9, 3.3), g(11, 3.3)],):
                b.face('paint', q, stripe)
                b.face('paint', q[::-1], stripe)
        if detail == 0:
            for k in range(22):
                q = [at(10.4 - k * 0.85, v * 1.97, 3.75), at(10.1 - k * 0.85, v * 1.97, 3.75), at(10.1 - k * 0.85, v * 1.95, 4.15), at(10.4 - k * 0.85, v * 1.95, 4.15)]
                b.face('glass', q, '#ffffff')
                b.face('glass', q[::-1], '#ffffff')
            q = [at(15.9, v * 0.25, 4.45), at(14.6, v * 1.35, 4.3), at(13.6, v * 1.35, 4.85), at(14.6, v * 0.25, 5.05)]
            b.face('glass', q, '#ffffff')
            b.face('glass', q[::-1], '#ffffff')
    fin = [(-12.5, 5.2), (-16.6, 9.8), (-18.6, 9.8), (-17.8, 4.8)]
    for v in (-0.13, 0.13):
        f = [at(p, v, h) for p, h in fin]
        b.face('paint', f, stripe)
        b.face('paint', f[::-1], stripe)
    if detail < 2:
        for f, v in ((12.5, 0), (-1.5, 2.6), (-1.5, -2.6)):
            p = at(f, v, 0)
            b.tube('metal', (p[0], y, p[2]), 0.1 * size, 0.1 * size, 2.4 * size, 6, '#9a9ea2')
            b.tube('paint', (p[0], y + 0.02, p[2]), 0.42 * size, 0.42 * size, 0.8 * size, 8, '#1c1d1f')
    if detail == 0:
        m = at(-0.5, 0, 3.4)
        solid.box('collision', m, (34 * size, 3.6 * size, 3.6 * size), yaw=-heading)
        for f, v in ((12.5, 0), (-1.5, 2.6), (-1.5, -2.6)):
            p = at(f, v, 0.8)
            solid.box('collision', p, (0.8, 1.7 * size, 0.8), yaw=-heading)


def airfield(detail, ground, solid, data, world, lists):
    b = Build()
    cell = (15, 30, 60)[detail]
    for name, lift in (('apron', 0.04), ('apronNorth', 0.04), ('apronEast', 0.04), ('apronMaintenance', 0.045)):
        pave(b, 'tarmac', CIVIC[name], ground, lift, '#d9d6cc', cell)
    grey = '#a9a9a8'
    for name, wide in (('taxiF', 23), ('taxiEast', 23)):
        pave(b, 'tarmac', strip([tuple(p) for p in CIVIC[name]], wide), ground, 0.05, grey, cell)
    # Drawn on the map as a line along one edge, these are the ways off the runway.
    for name in ('taxiD', 'taxiB', 'taxiE'):
        ring = [tuple(p) for p in CIVIC[name]]
        pave(b, 'tarmac', strip(ring, 23), ground, 0.055, grey, cell)
    pave(b, 'tarmac', strip(STRIP, 45), ground, 0.06, '#8f8f90', cell)
    long = math.dist(NORTH, SOUTH_END)
    way = ((SOUTH_END[0] - NORTH[0]) / long, (SOUTH_END[1] - NORTH[1]) / long)
    side = (-way[1], way[0])
    def spot(along, across):
        return (NORTH[0] + way[0] * along + side[0] * across, NORTH[1] + way[1] * along + side[1] * across)
    def paint(u0, u1, v0, v1, colour='#f4f4ef'):
        """A painted patch, in lengths short enough to follow the ground."""
        n = max(1, math.ceil((u1 - u0) / (15 if detail == 0 else 45)))
        for k in range(n):
            a, c = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            q = [spot(a, v1), spot(c, v1), spot(c, v0), spot(a, v0)]
            if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(q, q[1:] + q[:1])) > 0:
                q = q[::-1]
            b.face('marking', [(x, ground(x, z) + 0.075, z) for x, z in q], colour)
    for v in (-21.8, 20.9):
        paint(0, long, v, v + 0.9)
    if detail < 2:
        for k in range(int((long - 400) / 50)):
            paint(200 + k * 50, 230 + k * 50, -0.45, 0.45)
        for end in (0, 1):
            # Piano keys, the runway's number, and the touchdown and aiming marks. Landing planes come over the end.
            edge = (math.dist(NORTH, CIVIC['runwayNorth'][-1]), long - math.dist(SOUTH_END, CIVIC['runwaySouth'][0]))[end]
            f = 1 if end == 0 else -1
            def mark(a, c, v0, v1):
                p, q = edge + f * a, edge + f * c
                paint(min(p, q), max(p, q), v0, v1)
            for k in range(6):
                for v in (3 + k * 3.2, -4.8 - k * 3.2):
                    mark(6, 36, v, v + 1.8)
            for a in (150, 300, 450):
                for v in (9, 12, 15) if a == 150 else (9, 12) if a == 300 else (9,):
                    mark(a, a + 22.5, v, v + 1.8)
                    mark(a, a + 22.5, -v - 1.8, -v)
            for v in (9, -17):
                mark(385, 425, v, v + 8)
            if detail == 0:
                # The numbers read toward a pilot coming in: 20 from the north, 02 from the south.

                facade._signs = facade._signs or json.load(open(f'{DATA}/signs.json'))
                g = facade._signs['runwaySouth' if end == 0 else 'runwayNorth']
                k = 11 / g['h']
                for x0, y0, x1, y1 in g['rects']:
                    flip = 1 if end == 0 else -1
                    v0, v1 = sorted(((x0 - g['w'] / 2) * k * flip, (x1 - g['w'] / 2) * k * flip))
                    mark(46 + y0 * k * 1.4, 46 + y1 * k * 1.4, v0, v1)
    # Aircraft on their stands: across the apron before the terminal, and small ones by the domestic hall.
    turn = math.atan2(way[1], way[0])
    for k, (x, z, size, stripe, prop) in enumerate((
            (-672, -1003, 1.05, '#24508f', False), (-716, -894, 1.05, '#b3272d', False), (-640, -1080, 1.05, '#2f8f6b', False),
            (-585, -1215, 0.72, '#c8102e', True), (-568, -1258, 0.72, '#2f8f5a', True), (-540, -1290, 0.72, '#d98a1f', True))):
        aircraft(b, solid, ground, x, z, turn - math.pi / 2, size, detail, stripe, prop)
    return b


def grounds(name):
    if name == 'airfield':
        return clears(name)
    s = Site(None, None, None, O, TURN, 0)
    return [[list(s.p(u, v)) for u, v in ((-200, -110), (215, -110), (215, 84), (-200, 84))], [[-700, -1430], [-480, -1430], [-480, -1300], [-700, -1300]]]


def clears(name):
    if name == 'airfield':
        return [[list(p) for p in strip(STRIP, 150)]] + [[list(p) for p in CIVIC[k][:-1]] for k in ('apron', 'apronNorth', 'apronEast', 'apronMaintenance')] + [[list(p) for p in strip([tuple(q) for q in CIVIC['taxiF']], 40)]]
    s = Site(None, None, None, O, TURN, 0)
    box = lambda u0, u1, v0, v1: [list(s.p(u, v)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    return [box(-14, 183, -103, 21), box(183, 200, -80, 0), box(-107, -22, -28, -8), [list(p) for p in outline(CIVIC['officesEast'])],
            [list(p) for p in outline(CIVIC['arrivals'])], [list(p) for p in outline(CIVIC['domestic'])],
            [[-652, -1500], [-584, -1523], [-552, -1424], [-596, -1408]]]


SITES = [('airport', terminal, [-965, -1525, -500, -875]), ('airfield', airfield, [-1275, -2310, -90, 945])]
