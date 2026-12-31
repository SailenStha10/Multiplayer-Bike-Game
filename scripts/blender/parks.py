# Dharahara's tower (its park is in dharahara.py), and Tundikhel with the army pavilion and the Shahid Gate.
#
# Measured (OpenStreetMap): the new tower's round foot (15 m across) and its platform (27 m), the old
# tower's stump and the walls round it, the park, the three grounds, the five stands of the
# pavilion and the memorial's circle.
# ESTIMATED from photos (references/commons/dharahara-*, tundikhel-*): every height and colour. The
# tower's 84 m is the top of the 72 to 84 m that sources give, and fits a 2021 photo against the
# mapped foot. NOT SEEN in any photo: the stump, the park's ground and furniture, the fences'
# line and gates, where the trees stand.
import math
from common import Build, chance, clearance, inside
from temples import beam

WHITE, TRIM, SHADE, GILT, DARK = '#eeebe3', '#dcd8cd', '#8d8a82', '#d3a62c', '#1b1c20'
BRICK, STONE, GREEN, ROOF_GREY, FLAG = '#c9b0a0', '#c6c2b8', '#2f7d5a', '#7d848c', '#b3202a'

# Food and beds that the game stands by the roads here (not in the map): fences and trees keep
# well off them. tests/models.test.ts fails if one moves and is built over.
STOPS = [(-5054, -1619), (-5062, -1598), (-5038, -1726)]
ROOM = 13


def at_a_stop(p):
    return any(math.dist(p, s) < ROOM for s in STOPS)


TOWER, PLATFORM = 1413193271, 1414854505
STANDS = (194732121, 906091980, 194732123, 906091979, 194732122)
PARK, GROUNDS, MEMORIAL = 1363556903, (81148059, 81148060, 184884797), 193705373


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def radius(ring):
    c = middle(ring)
    return sum(math.dist(c, p) for p in ring) / len(ring)


def lathe(b, mat, x, z, profile, sides, colour):
    """A turned shape about an upright axis: profile is [(radius, height)] from the bottom up."""
    def ring(r, y):
        return [(x + r * math.cos(-k * math.tau / sides), y, z + r * math.sin(-k * math.tau / sides)) for k in range(sides)]
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        low, high = ring(r0, y0), ring(r1, y1)
        for k in range(sides):
            n = (k + 1) % sides
            b.face(mat, [low[k], low[n], high[n], high[k]], colour)


def disc(b, mat, x, z, y, r, sides, colour):
    b.face(mat, [(x + r * math.cos(-k * math.tau / sides), y, z + r * math.sin(-k * math.tau / sides)) for k in range(sides)], colour)


def on_wall(b, mat, x, z, r, angle, y, w, h, colour, out=0.04, round_top=False):
    """A flat shape lying on the side of a tower: a window or a door."""
    c, s = math.cos(angle), math.sin(angle)
    def at(u, v):
        return (x + c * (r + out) - s * u, v, z + s * (r + out) + c * u)
    if round_top:
        pts = [(-w / 2, y), (w / 2, y)] + [(w / 2 * math.cos(a), y + h + w / 2 * math.sin(a)) for a in [k * math.pi / 6 for k in range(7)]]
    else:
        pts = [(w / 2 * math.cos(a), y + h / 2 * math.sin(a)) for a in [k * math.tau / 10 for k in range(10)]]
    b.face(mat, [at(u, v) for u, v in reversed(pts)], colour)


def shaft_radius(h):
    return 7.6 - (7.6 - 5.1) * h / 65.5


def tower(b, solid, ring, ground, detail):
    x, z = middle(ring)
    y = ground(x, z) + 1.2  # it stands on the platform
    sides = (48, 24, 12)[detail]
    lathe(b, 'render', x, z, [(shaft_radius(h), y + h) for h in (0, 16, 32, 48, 65.5)], sides, WHITE)
    # The mouldings that ring it.
    for k in range(9):
        h = 3.2 + k * 6.9
        r = shaft_radius(h)
        if detail < 2:
            lathe(b, 'render', x, z, [(r, y + h - 0.45), (r + 0.34, y + h - 0.2), (r + 0.34, y + h + 0.2), (r, y + h + 0.45)], sides, TRIM)
    # The gallery: a flaring slab, then the drum, the dome and the gilt finial.
    r = shaft_radius(65.5)
    lathe(b, 'render', x, z, [(r, y + 63.4), (r + 0.9, y + 64.4), (8.0, y + 65.0), (8.0, y + 65.7), (4.9, y + 65.7)], sides, TRIM)
    lathe(b, 'render', x, z, [(4.6, y + 65.7), (4.6, y + 69.8), (5.15, y + 70.0), (5.15, y + 70.5), (4.5, y + 70.7),
                              (4.5, y + 71.8), (5.0, y + 72.0), (5.0, y + 72.5), (4.7, y + 72.6)], sides, WHITE)
    dome = [(4.7 * math.cos(a), y + 72.6 + 4.9 * math.sin(a)) for a in [k * math.pi / 2 / 8 for k in range(8)]] + [(0.7, y + 77.5)]
    lathe(b, 'render', x, z, dome, sides, WHITE)
    lathe(b, 'gilt', x, z, [(0.95, y + 77.4), (0.75, y + 78.2), (0.3, y + 78.7), (0.55, y + 79.2), (0.18, y + 79.8),
                            (0.35, y + 80.4), (0.12, y + 80.9), (0.22, y + 81.6), (0.05, y + 82.8)], max(8, sides // 3), GILT)
    if detail == 2:
        return
    # Small round windows, climbing round the shaft.
    for k in range(18):
        h = 6.6 + k * 3.2
        a = k * 2.3
        on_wall(b, 'render', x, z, shaft_radius(h), a, y + h, 1.05, 1.05, SHADE, 0.05)
        on_wall(b, 'paint', x, z, shaft_radius(h), a, y + h, 0.68, 0.68, DARK, 0.08)
    for k in range(8):
        a = k * math.tau / 8 + 0.2
        on_wall(b, 'paint', x, z, 4.6, a, y + 65.9, 1.2, 1.9, DARK, 0.05, round_top=True)
    # The railing, and the little flags tied to it.
    posts = 40 if detail == 0 else 16
    lathe(b, 'metal', x, z, [(7.8, y + 66.95), (7.8, y + 67.05)], sides, DARK)
    for k in range(posts):
        a = k * math.tau / posts
        px, pz = x + 7.8 * math.cos(a), z + 7.8 * math.sin(a)
        b.box('metal', (px, y + 66.35, pz), (0.09, 1.3, 0.09), DARK)
        if detail == 0 and k % 2 == 0:
            q = (x + 7.85 * math.cos(a + 0.07), z + 7.85 * math.sin(a + 0.07))
            b.face('cloth', [(px, y + 66.0, pz), (q[0], y + 66.15, q[1]), (px, y + 66.8, pz)], FLAG)
    solid.tube('collision', (x, y - 2, z), 7.7, 7.2, 16, 16)


def platform(b, solid, ring, ground, detail):
    x, z = middle(ring)
    y = ground(x, z)
    r = radius(ring)
    sides = (48, 24, 12)[detail]
    lathe(b, 'stone', x, z, [(r, y - 0.5), (r, y + 1.0), (r - 0.3, y + 1.2)], sides, STONE)
    disc(b, 'stone', x, z, y + 1.2, r - 0.3, sides, STONE)
    if detail == 0:
        for k in range(36):
            if k % 9 == 0:
                continue  # four ways up
            a = k * math.tau / 36
            b.box('render', (x + (r - 0.5) * math.cos(a), y + 1.7, z + (r - 0.5) * math.sin(a)), (0.22, 1.0, 0.22), WHITE, -a)
        lathe(b, 'render', x, z, [(r - 0.55, y + 2.15), (r - 0.55, y + 2.3), (r - 0.45, y + 2.3)], sides, WHITE)
    solid.tube('collision', (x, y - 0.5, z), r, r, 2.6, 20)


def drape(b, mat, ring, ground, lift, colour, step, roads=(), s=2.0, shade=lambda i, j: 1.0):
    """Covers an outline with squares lying on the ground, keeping off the roads."""
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    j, z = 0, min(zs)
    while z < max(zs):
        i, x = 0, min(xs)
        while x < max(xs):
            c = (x + step / 2, z + step / 2)
            if inside(c, ring) and clearance(c, roads) > step * 0.6:
                q = [(x, z + step), (x + step, z + step), (x + step, z), (x, z)]
                b.face(mat, [(px, ground(px, pz) + lift, pz) for px, pz in q], colour, uv=[(px / s, -pz / s) for px, pz in q], shade=[shade(i, j)] * 4)
            x += step
            i += 1
        z += step
        j += 1


def flag(*a):
    import facade
    facade.flag(*a)


def stand(b, solid, ring, ground, detail, main):
    """One roof of the pavilion over its stepped seats, facing south over the field (tundikhel-2, -3, -6)."""
    ring = ring[:-1] if ring[0] == ring[-1] else ring
    # The long edge facing south gives the angle.
    edges = sorted(zip(ring, ring[1:] + ring[:1]), key=lambda e: -math.dist(*e))[:2]
    a, c = max(edges, key=lambda e: e[0][1] + e[1][1])
    if a[0] > c[0]:
        a, c = c, a
    wide = math.dist(a, c)
    u = ((c[0] - a[0]) / wide, (c[1] - a[1]) / wide)
    n = (-u[1], u[0])  # out of the front, southwards
    x, z = middle(ring)
    deep = 2 * abs((a[0] - x) * n[0] + (a[1] - z) * n[1])
    y = ground(x, z)
    yaw = math.atan2(-u[1], u[0])
    def at(s, h, f):
        return (x + u[0] * s + n[0] * f, y + h, z + u[1] * s + n[1] * f)
    def slope(mat, pts, tone, both=None):
        """A face and its back."""
        b.face(mat, pts, tone)
        b.face(mat, pts[::-1], both or tone)
    rows, rise = (11, 0.36) if main else (7, 0.34)
    tread = deep * 0.8 / rows
    front, back = deep * 0.42, deep * 0.42 - rows * tread
    seats = wide - (0.9 if main else 1.4)
    for k in range(rows):
        h = 0.35 + k * rise
        f = front - (k + 0.5) * tread
        b.box('render', at(0, h / 2 - 0.15, f), (seats, h + 0.3, tread + 0.01), WHITE if main else ('#e4e2d9' if k % 2 else '#dbd9d0'), yaw, skip=('bottom',))
        if detail == 0 and not main:
            # Rows of dark chairs, a gap for each aisle.
            for i in range(int(seats / 0.62)):
                s = -seats / 2 + 0.4 + i * 0.62
                if abs(abs(s) - seats * 0.25) < 0.55:
                    continue
                b.box('paint', at(s, h + 0.4, f), (0.46, 0.05, 0.4), '#24272a', yaw)
                b.box('paint', at(s, h + 0.64, f - 0.2), (0.46, 0.44, 0.04), '#2b2f33', yaw)
    top = 0.35 + (rows - 1) * rise
    if main:
        # A landing at the top for the chief guest, stairs with green cheeks up each side.
        b.box('render', at(0, top / 2, (back - deep / 2) / 2), (seats, top, back + deep / 2), WHITE, yaw, skip=('bottom',))
        for sg in (-1, 1):
            for s in (0.16, 0.49):
                p, q = at(sg * wide * s, 0.6, front + 0.1), at(sg * wide * s, top + 0.8, back)
                for o in (-0.11, 0.11):
                    f = [at(sg * wide * s + o, -0.2, front + 0.15), at(sg * wide * s + o, 0.75, front + 0.15), at(sg * wide * s + o, top + 0.8, back), at(sg * wide * s + o, -0.2, back)]
                    slope('paint', f, GREEN)
                b.face('paint', [at(sg * wide * s - 0.11, 0.75, front + 0.15), at(sg * wide * s + 0.11, 0.75, front + 0.15), at(sg * wide * s + 0.11, top + 0.8, back), at(sg * wide * s - 0.11, top + 0.8, back)], '#3a9a70')
        if detail == 0:
            for i in range(9):
                s = (i - 4) * 0.95
                b.box('cloth', at(s, top + 0.45, back - 0.7), (0.7, 0.14, 0.62), '#8d2430', yaw)
                b.box('cloth', at(s, top + 0.85, back - 1.0), (0.7, 0.9, 0.12), '#8d2430', yaw)
        height = top + 4.6
        # Green frame: paired posts with a cross beam, and the broad flat roof edged in yellow.
        for s in (-wide * 0.46, -wide * 0.2, wide * 0.2, wide * 0.46):
            for f in (back - 0.2, -deep / 2 + 0.35):
                b.box('paint', at(s, height / 2, f), (0.42, height, 0.42), GREEN, yaw)
                b.box('paint', at(s, height - 0.4, f), (1.0, 0.24, 0.5), '#3a9a70', yaw)
                solid.box('collision', at(s, 1.5, f), (0.6, 3.0, 0.6), yaw=yaw)
            b.box('paint', at(s, height - 0.2, 0.6), (0.34, 0.4, deep), GREEN, yaw)
        b.box('paint', at(0, top + 1.5, -deep / 2 + 0.2), (wide * 0.92, 2.4, 0.16), '#bfe3d0', yaw)
        for s in (-wide * 0.33, 0, wide * 0.33):
            b.box('glass', at(s, top + 3.3, -deep / 2 + 0.2), (wide * 0.24, 1.0, 0.1), '#39464d', yaw)
        b.box('render', at(0, height + 0.18, 0.7), (wide + 2.2, 0.36, deep + 2.6), '#e9e4d2', yaw)
        for f, l in ((deep / 2 + 2.02, wide + 2.3), (-deep / 2 - 0.62, wide + 2.3)):
            b.box('paint', at(0, height + 0.2, f), (l, 0.5, 0.1), '#d9a227', yaw)
        for s in (-wide / 2 - 1.12, wide / 2 + 1.12):
            b.box('paint', at(s, height + 0.2, 0.7), (0.1, 0.5, deep + 2.7), '#d9a227', yaw)
        if detail < 2:
            for s in (-wide * 0.4, wide * 0.4):
                p = at(s, 0, front + 1.3)
                flag(b, p[0], p[2], p[1], 7.5, detail)
            # The saluting base, a white block with a green rail before the steps.
            b.box('render', at(0, 0.55, front + 2.6), (3.0, 1.1, 2.2), WHITE, yaw, skip=('bottom',))
            b.box('cloth', at(0, 1.12, front + 2.6), (2.6, 0.04, 1.9), '#8d2430', yaw)
            for s in (-1.4, 1.4):
                b.box('paint', at(s, 1.6, front + 2.6), (0.08, 1.0, 2.1), GREEN, yaw)
        solid.box('collision', at(0, 0.5, front + 2.6), (3.0, 1.1, 2.2), yaw=yaw)
    else:
        height = top + 2.9
        posts_at = [-wide / 2 + 0.3 + (wide - 0.6) * i / 5 for i in range(6)]
        for s in posts_at:
            for f, h in ((front - 0.3, height - 0.25), (-deep / 2 + 0.3, height + 0.15)):
                b.box('paint', at(s, h / 2, f), (0.16, h, 0.16), GREEN, yaw)
                solid.box('collision', at(s, 1.5, f), (0.4, 3.0, 0.4), yaw=yaw)
            if detail < 2:
                # Trusses under the sheets.
                beam(b, 'paint', at(s, height - 0.3, front - 0.3), at(s, height + 0.95, 0), 0.08, '#4a5056')
                beam(b, 'paint', at(s, height + 0.95, 0), at(s, height + 0.1, -deep / 2 + 0.3), 0.08, '#4a5056')
                beam(b, 'paint', at(s, height - 0.3, front - 0.3), at(s, height + 0.1, -deep / 2 + 0.3), 0.07, '#4a5056')
        ridge = height + 1.15
        for side in (-1, 1):
            q = [at(-wide / 2 - 0.9, height - 0.15, side * (deep / 2 + 1.0)), at(wide / 2 + 0.9, height - 0.15, side * (deep / 2 + 1.0)), at(wide / 2 + 0.1, ridge, 0), at(-wide / 2 - 0.1, ridge, 0)]
            q = q if side > 0 else q[::-1]
            b.face('metal', q, '#5d666c')
            b.face('metal', q[::-1], '#8b9195')
            if detail == 0:
                # The ribs of the sheets.
                for i in range(int(wide / 0.9)):
                    s = -wide / 2 + 0.4 + i * 0.9
                    beam(b, 'metal', at(s, height - 0.11, side * (deep / 2 + 1.0)), at(s, ridge + 0.03, 0), 0.05, '#515a60', sides=(0,))
            b.box('paint', at(0, height - 0.2, side * (deep / 2 + 1.0)), (wide + 1.8, 0.16, 0.08), GREEN, yaw)
        for sg in (-1, 1):
            f = [at(sg * (wide / 2 + 0.9), height - 0.15, deep / 2 + 1.0), at(sg * (wide / 2 + 0.9), height - 0.15, -deep / 2 - 1.0), at(sg * (wide / 2 + 0.1), ridge, 0)]
            slope('metal', f, '#6a7379')
        # A low white back wall with green boards, and green cheeks at the ends.
        b.box('render', at(0, top / 2 + 0.5, -deep / 2 + 0.12), (wide - 0.4, top + 1.0, 0.2), WHITE, yaw)
        for sg in (-1, 1):
            s = sg * (wide / 2 - 0.45)
            f = [at(s, -0.2, front + 0.1), at(s, 0.85, front + 0.1), at(s, top + 0.9, back), at(s, -0.2, back)]
            slope('paint', f, GREEN)
    if detail < 2:
        # Green rail along the front, open in the middle and at the aisles.
        f = front + 0.55
        k = int(wide * 0.94 / 1.5)
        for i in range(k):
            s = -wide * 0.47 + i * 1.5
            if abs(s + 0.75) < (3.4 if main else 1.4):
                continue
            b.box('paint', at(s, 0.5, f), (0.07, 1.0, 0.07), GREEN, yaw)
            for h in (0.45, 0.98):
                b.box('paint', at(s + 0.75, h, f), (1.5, 0.05, 0.05), GREEN, yaw)
    # Walkers climb the seats.
    f = [at(-seats / 2, -0.05, front + 0.3), at(seats / 2, -0.05, front + 0.3), at(seats / 2, top, back + tread), at(-seats / 2, top, back + tread)]
    solid.face('collision', f)
    solid.face('collision', f[::-1])
    solid.box('collision', at(0, (top + 1) / 2, (back + tread - deep / 2) / 2), (seats, top + (0 if main else 1), max(0.3, back + tread + deep / 2)), yaw=yaw)


GAP = 62  # metres of wall between one way in and the next


def railing(b, solid, ring, ground, detail, roads, keep_off):
    """The white concrete wall of Tundikhel: two rows of openings under a rounded cap, with a round
    opening on a taller block every so often (tundikhel-1), and gate pillars at the ways in."""
    walked, was_open = 0.0, True
    for a, c in zip(ring, ring[1:] + ring[:1]):
        length = math.dist(a, c)
        n = max(1, round(length / 2.6))
        for k in range(n):
            p, q = (a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n), (a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n)
            walked += math.dist(p, q)
            mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            road = min(clearance(p, roads), clearance(mid, roads), clearance(q, roads)) < 1.2
            gate = walked % GAP < 7
            shut = not (gate or road or keep_off(mid))
            yaw = math.atan2(-(q[1] - p[1]), q[0] - p[0])
            if shut == was_open and not road and clearance(p, roads) > 1.4:
                # Where the wall ends beside a way in: a pillar with a ball on it.
                h = ground(*p)
                b.box('render', (p[0], h + 0.85, p[1]), (0.62, 2.1, 0.62), WHITE, yaw, skip=('bottom',))
                b.box('render', (p[0], h + 1.95, p[1]), (0.82, 0.14, 0.82), TRIM, yaw)
                if detail < 2:
                    b.blob('render', (p[0], h + 2.24, p[1]), 0.24, WHITE, squash=1.0)
                solid.box('collision', (p[0], h + 1.0, p[1]), (0.62, 2.0, 0.62), yaw=yaw)
            was_open = not shut
            if not shut:
                continue
            y0, y1, span = ground(*p), ground(*q), math.dist(p, q)
            y = (y0 + y1) / 2
            tilt = lambda u, h, o=0.0: (p[0] + (q[0] - p[0]) * u - (q[1] - p[1]) / span * o, y0 + (y1 - y0) * u + h, p[1] + (q[1] - p[1]) * u + (q[0] - p[0]) / span * o)
            def bar(h0, h1, t, tone):
                for sg in (-1, 1):
                    f = [tilt(0, h0, sg * t), tilt(1, h0, sg * t), tilt(1, h1, sg * t), tilt(0, h1, sg * t)]
                    b.face('render', f if sg > 0 else f[::-1], tone)
                b.face('render', [tilt(0, h1, t), tilt(1, h1, t), tilt(1, h1, -t), tilt(0, h1, -t)], tone)
            bar(-0.4, 0.2, 0.17, TRIM)
            bar(0.92, 1.06, 0.13, WHITE)
            bar(1.06, 1.13, 0.17, '#e6e3da')
            if detail < 2:
                bar(0.52, 0.6, 0.06, WHITE)
                for t in ((0.0, 0.25, 0.5, 0.75) if detail == 0 else (0.0, 0.5)):
                    m = tilt(t, 0.55)
                    b.box('render', m, (0.24 if t == 0 else 0.09, 0.78, 0.26 if t == 0 else 0.13), WHITE, yaw, skip=('bottom', 'top'))
            if int(walked / 26) != int((walked - span) / 26) and detail < 2:
                # The round opening, a ring standing in the wall.
                m, sides = tilt(0.5, 1.18), 20 if detail == 0 else 10
                for i in range(sides):
                    a0, a1 = i * math.tau / sides, (i + 1) * math.tau / sides
                    pt = lambda r, w, o: (m[0] + (q[0] - p[0]) / span * r * math.cos(w) - (q[1] - p[1]) / span * o, m[1] + r * math.sin(w), m[2] + (q[1] - p[1]) / span * r * math.cos(w) + (q[0] - p[0]) / span * o)
                    for o in (-0.2, 0.2):
                        f = [pt(0.62, a0, o), pt(0.92, a0, o), pt(0.92, a1, o), pt(0.62, a1, o)]
                        b.face('render', f if o > 0 else f[::-1], WHITE)
                    b.face('render', [pt(0.92, a0, 0.2), pt(0.92, a0, -0.2), pt(0.92, a1, -0.2), pt(0.92, a1, 0.2)], '#e6e3da')
                    b.face('render', [pt(0.62, a0, -0.2), pt(0.62, a0, 0.2), pt(0.62, a1, 0.2), pt(0.62, a1, -0.2)], TRIM)
            solid.box('collision', (mid[0], y + 0.5, mid[1]), (span, 1.3, 0.34), yaw=yaw)


def memorial(b, solid, ring, ground, detail):
    """The Shahid Gate: two pointed arches of stone crossing under a crown, a bust in each face."""
    x, z = middle(ring)
    y = ground(x, z)
    b.tube('stone', (x, y - 0.3, z), 10.0, 9.6, 1.0, 24, STONE)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        # One leg: a square shaft curving in to the middle, banded in dark and pale stone.
        def section(t):
            r = 5.6 - 4.9 * t ** 1.7
            h = 0.6 + 10.4 * math.sin(t * math.pi / 2) ** 0.9
            w = 0.85 - 0.2 * t
            return [(x + c * (r + o) - s * side, y + h, z + s * (r + o) + c * side) for o, side in ((w, w), (w, -w), (-w, -w), (-w, w))]
        steps = 14 if detail == 0 else 6
        for i in range(steps):
            low, high = section(i / steps), section((i + 1) / steps)
            tone = '#77706a' if i % 2 else '#aaa296'
            for j in range(4):
                m = (j + 1) % 4
                b.face('stone', [low[j], low[m], high[m], high[j]], tone, uv=[(0, 0), (0.7, 0), (0.7, 0.4), (0, 0.4)])
        solid.box('collision', (x + c * 5.2, y + 2, z + s * 5.2), (1.8, 4, 1.8), yaw=-a)
        if detail < 2:
            px, pz = x + c * 7.6, z + s * 7.6
            b.box('stone', (px, y + 1.6, pz), (0.9, 1.8, 0.9), STONE, -a)
            b.blob('paint', (px, y + 2.95, pz), 0.42, '#1d1b18', seed=k, squash=1.15)
    b.box('stone', (x, y + 11.6, z), (8.4, 0.9, 2.2), '#6b645d')
    b.box('stone', (x, y + 12.3, z), (6.0, 0.6, 1.8), '#8c857b')
    b.tube('gilt', (x, y + 12.6, z), 1.0, 0.25, 1.6, 10, GILT)
    b.blob('paint', (x, y + 9.3, z), 0.85, '#1d1b18', seed=9, squash=1.25)
    b.box('stone', (x, y + 8.2, z), (1.7, 0.5, 1.7), '#6b645d')


def curve(pts, step=3.0):
    """A smooth line through the points."""
    out = []
    pts = [pts[0]] + list(pts) + [pts[-1]]
    for p0, p1, p2, p3 in zip(pts, pts[1:], pts[2:], pts[3:]):
        n = max(1, round(math.dist(p1, p2) / step))
        for i in range(n):
            t = i / n
            out.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    return out + [pts[-1]]


def trail(b, line, half, ground, roads, tone, lift=0.06, ragged=0.2, mat='concrete'):
    """A path worn in the grass, its edges never quite straight."""
    edge = []
    for i, p in enumerate(line):
        a, c = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        l = math.dist(a, c) or 1
        n = (-(c[1] - a[1]) / l, (c[0] - a[0]) / l)
        w = [half * (1 + ragged * (chance(p[0], i, k) - 0.5) * 2) for k in (1, 2)]
        edge.append(((p[0] + n[0] * w[0], p[1] + n[1] * w[0]), (p[0] - n[0] * w[1], p[1] - n[1] * w[1])))
    for (a, d), (e, f), p in zip(edge, edge[1:], line):
        if clearance(p, roads) < half + 0.6:
            continue
        q = [a, e, f, d]
        area2 = sum(m[0] * r[1] - r[0] * m[1] for m, r in zip(q, q[1:] + q[:1]))
        q = q if area2 < 0 else q[::-1]
        b.face(mat, [(cx, ground(cx, cz) + lift, cz) for cx, cz in q], tone, uv=[(cx / 3, -cz / 3) for cx, cz in q])


def tundikhel(detail, ground, solid, data, world, lists):
    from ground import bench
    b = Build()
    hard = solid if detail == 0 else Build()
    grounds = [data['grounds'][str(k)] for k in GROUNDS]
    stands = [data['shapes'][str(k)] for k in STANDS]
    roads = world.near((-5090, -1770, -4760, -1030), 20)
    for k, ring in enumerate(stands):
        stand(b, hard, ring, ground, detail, STANDS[k] == 194732123)
    memorial(b, hard, data['grounds'][str(MEMORIAL)], ground, detail)

    def near_stand(p):
        return at_a_stop(p) or any(math.dist(p, middle(s)) < 21 for s in stands)

    for i, ring in enumerate(grounds):
        ring = ring[:-1] if ring[0] == ring[-1] else ring
        if i == 2:
            # The line between the two great grounds has one wall, not two.
            shared = lambda p, q=ring: abs(p[1] + 1345) < 9 and -5049 < p[0] < -4799
            railing(b, hard, ring, ground, detail, roads, lambda p: near_stand(p) or shared(p))
        else:
            railing(b, hard, ring, ground, detail, roads, near_stand)
    if detail < 2:
        step = 2.0 if detail == 0 else 7.0
        SAND, PALE_SAND = '#efe3cb', '#f2e8d4'
        # The gravel road before the stands, the great loop round the parade ground, and short cuts over it.
        for line, half, tone in (
                ([(-5024, -1560), (-4960, -1557), (-4900, -1555), (-4830, -1549)], 3.0, '#dedace'),
                ([(-5000, -1548), (-4950, -1530), (-4900, -1524), (-4850, -1518), (-4822, -1480), (-4822, -1420), (-4840, -1380), (-4900, -1364), (-4970, -1366), (-5012, -1390), (-5016, -1430), (-5008, -1480), (-5002, -1520), (-5000, -1548)], 1.7, PALE_SAND),
                ([(-5024, -1352), (-4985, -1400), (-4930, -1436), (-4880, -1490), (-4826, -1545)], 1.0, SAND),
                ([(-5014, -1500), (-4960, -1480), (-4900, -1448), (-4850, -1400), (-4812, -1352)], 0.8, SAND),
                ([(-5044, -1330), (-4980, -1290), (-4920, -1230), (-4860, -1180), (-4802, -1130)], 1.2, SAND),
                ([(-5050, -1140), (-4990, -1170), (-4930, -1180), (-4870, -1240), (-4806, -1300)], 1.0, SAND),
                ([(-5010, -1700), (-4950, -1672), (-4890, -1650), (-4815, -1640)], 1.0, SAND)):
            trail(b, curve(line, step), half, ground, roads, tone, 0.06 + 0.004 * (half < 1.5))
        # Bare patches, where cricket is played every evening: strips with chalk creases and stumps.
        for x, z, yaw in ((-4880, -1400, 0.3), (-4975, -1505, 1.2), (-4930, -1290, 0.1), (-4850, -1150, 1.4)):
            c, sn = math.cos(yaw), math.sin(yaw)
            at = lambda u, v: (x + c * u + sn * v, z - sn * u + c * v)
            patch = [at(13 * math.cos(-k * math.tau / 18) * (0.85 + 0.3 * chance(k, x)), 4.2 * math.sin(-k * math.tau / 18) * (0.8 + 0.4 * chance(x, k))) for k in range(18)]
            b.face('concrete', [(p[0], ground(*p) + 0.07, p[1]) for p in patch[::-1]], '#ecdfc4', uv=[(p[0] / 3, -p[1] / 3) for p in patch[::-1]])
            if detail == 0:
                for sg in (-1, 1):
                    q = [at(sg * 8.8 - 0.04, 1.4), at(sg * 8.8 + 0.04, 1.4), at(sg * 8.8 + 0.04, -1.4), at(sg * 8.8 - 0.04, -1.4)]
                    b.face('marking', [(p[0], ground(*p) + 0.1, p[1]) for p in q], '#f2efe6')
                    for v in (-0.11, 0, 0.11):
                        p = at(sg * 10, v)
                        b.tube('wood', (p[0], ground(*p), p[1]), 0.022, 0.022, 0.75, 6, '#d2b27a')
        # A pair of football goals on the southern ground.
        for sg in (-1, 1):
            x, z = -4925 + sg * 38, -1225 - sg * 9
            c, sn = math.cos(0.23), math.sin(0.23)
            for v in (-3.2, 3.2):
                p = (x + sn * v, z + c * v)
                b.tube('paint', (p[0], ground(*p), p[1]), 0.06, 0.06, 2.4, 8, '#f0efe9')
                hard.box('collision', (p[0], ground(*p) + 1.2, p[1]), (0.2, 2.4, 0.2))
            h = ground(x, z) + 2.4
            beam(b, 'paint', (x - sn * 3.2, h, z - c * 3.2), (x + sn * 3.2, h, z + c * 3.2), 0.11, '#f0efe9')
        # Solar lamps along the gravel road, yellow bins, benches under the trees.
        for i in range(8):
            p = (-5012 + i * 25, -1551.5 + i * 0.6)
            h = ground(*p)
            b.tube('metal', (p[0], h - 0.2, p[1]), 0.09, 0.06, 6.0, 8, '#d9dbd8')
            f = [(p[0] - 0.75, h + 5.75, p[1] + 0.45), (p[0] + 0.75, h + 5.75, p[1] + 0.45), (p[0] + 0.75, h + 6.35, p[1] - 0.45), (p[0] - 0.75, h + 6.35, p[1] - 0.45)]
            b.face('glass', f, '#1c2c44')
            b.face('metal', f[::-1], '#b8bcbe')
            beam(b, 'metal', (p[0], h + 4.9, p[1]), (p[0], h + 5.2, p[1] + 1.1), 0.06, '#d9dbd8')
            b.box('lamp', (p[0], h + 5.18, p[1] + 1.2), (0.22, 0.08, 0.5), '#f4ecd2')
            b.box('metal', (p[0], h + 1.3, p[1] + 0.14), (0.4, 0.55, 0.26), '#c9ccca')
            hard.box('collision', (p[0], h + 1.5, p[1]), (0.3, 3.0, 0.3))
        for i, (x, z, a) in enumerate(((-5018, -1420, 1.57), (-5012, -1380, 1.4), (-4812, -1440, -1.57), (-4811, -1500, -1.57), (-4812, -1380, -1.57), (-4960, -1353, 3.14), (-4880, -1351, 3.14),
                                       (-5046, -1270, 1.5), (-5052, -1190, 1.5), (-4802, -1260, -1.57), (-4798, -1180, -1.57), (-4975, -1100, 0.2), (-4840, -1072, 0.2), (-4930, -1330, 0.0), (-4860, -1330, 0.0))):
            if clearance((x, z), roads) < 2:
                continue
            bench(b, hard, x, ground(x, z), z, a, detail, '#e9e6dc', 1.9)
            if i % 2 == 0:
                p = (x + 1.9 * math.cos(a), z - 1.9 * math.sin(a))
                b.tube('metal', (p[0], ground(*p) + 0.35, p[1]), 0.24, 0.27, 0.6, 10, '#d8b323')
                b.tube('metal', (p[0], ground(*p), p[1]), 0.03, 0.03, 1.1, 5, '#6b4a30')
        # The army's white marquee beside the stands, and the tall mast for the flag.
        x, z = -4835, -1595
        flag(b, -4925, -1541, ground(-4925, -1541), 16, detail)
        hard.box('collision', (-4925, ground(-4925, -1541) + 1.5, -1541), (0.4, 3.0, 0.4))
    if detail == 0:
        # Great trees round the edges in two loose rows, none out on the grass.
        for ring in grounds:
            cx, cz = middle(ring)
            for a, c in zip(ring, ring[1:]):
                length = math.dist(a, c)
                n = max(1, int(length / 10.5)) if length > 5 else 0
                for k in range(n):
                    f = (k + 0.5) / n
                    px, pz = a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f
                    # Square to the edge, whichever side is inside.
                    nx, nz = -(c[1] - a[1]) / length, (c[0] - a[0]) / length
                    if not inside((px + nx, pz + nz), ring):
                        nx, nz = -nx, -nz
                    deep = 4.5 if k % 2 else 9.5
                    p = (px + nx * deep, pz + nz * deep)
                    # The view over the middle wall stays open, and so does the front of the stands.
                    if abs(p[1] + 1345) < 14 and -5030 < p[0] < -4815 and chance(pz, px, 4) < 0.62:
                        continue
                    if chance(px, pz) < 0.16 or clearance(p, roads) < 3.6 or near_stand(p) or not inside(p, ring) or (-5005 < p[0] < -4840 and -1585 < p[1] < -1538):
                        continue
                    if any(math.dist(p, t[:2]) < 6.5 for t in lists['trees']):
                        continue
                    lists['trees'].append([round(p[0], 1), round(p[1], 1), round(1.45 + 0.75 * chance(pz, px), 2)])
                    hard.box('collision', (p[0], ground(*p) + 1.5, p[1]), (0.6, 3.0, 0.6))
    return b


def clears(data):
    """Ground where the generated town must leave no house."""
    return [data['shapes'][str(k)] for k in STANDS] + [data['grounds'][str(k)] for k in GROUNDS + (MEMORIAL,)]
