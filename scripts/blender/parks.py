# Dharahara with its park, and Tundikhel with the army pavilion and the Shahid Gate.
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

WHITE, TRIM, SHADE, GILT, DARK = '#eeebe3', '#dcd8cd', '#8d8a82', '#d3a62c', '#1b1c20'
BRICK, STONE, GREEN, ROOF_GREY, FLAG = '#c9b0a0', '#c6c2b8', '#2f7d5a', '#7d848c', '#b3202a'

# Homes, food and fuel that the game stands by the roads here (not in the map): fences and trees keep
# well off them. tests/models.test.ts fails if one moves and is built over.
STOPS = [(-5028, -1614), (-5017, -1669), (-5044, -1673), (-5054, -1620), (-5061, -1598), (-5038, -1726), (-5067, -1531), (-5074, -1547)]
ROOM = 13


def at_a_stop(p):
    return any(math.dist(p, s) < ROOM for s in STOPS)


TOWER, PLATFORM, STUMP = 1413193271, 1414854505, 257438046
ARCS = (1408802021, 1408802022)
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


def stump(b, solid, data, ground, detail):
    """What the 2015 earthquake left of the old tower, on its round base."""
    x, z = middle(data['shapes'][str(STUMP)])
    y = ground(x, z)
    r = radius(data['shapes'][str(STUMP)])
    sides = (32, 20, 10)[detail]
    lathe(b, 'stone', x, z, [(r, y - 0.4), (r, y + 0.6)], sides, STONE)
    disc(b, 'stone', x, z, y + 0.6, r, sides, STONE)
    top = [y + 6.5 + 3.5 * chance(k // 2, 7) for k in range(sides)]
    def ring(rad, heights):
        return [(x + rad * math.cos(-k * math.tau / sides), heights[k], z + rad * math.sin(-k * math.tau / sides)) for k in range(sides)]
    foot, outer, inner = ring(6.0, [y + 0.6] * sides), ring(5.6, top), ring(3.6, top)
    for k in range(sides):
        n = (k + 1) % sides
        b.face('brick', [foot[k], foot[n], outer[n], outer[k]], BRICK, uv=[(k * 0.6, 0), (k * 0.6 + 0.6, 0), (k * 0.6 + 0.6, 3), (k * 0.6, 3)])
        b.face('brick', [outer[k], outer[n], inner[n], inner[k]], '#a98f80')
    solid.tube('collision', (x, y, z), 6.2, 6.0, 7, 12)
    for line in data['walls']:
        for a, c in zip(line, line[1:]):
            wall(b, solid, a, c, ground, detail, 'brick', 1.2, 0.35, BRICK)


def wall(b, solid, a, c, ground, detail, mat, height, thick, colour):
    length = math.dist(a, c)
    if length < 0.3:
        return
    mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
    yaw = math.atan2(-(c[1] - a[1]), c[0] - a[0])
    y = ground(mx, mz)
    b.box(mat, (mx, y + height / 2, mz), (length, height, thick), colour, yaw, skip=('bottom',))
    if detail == 0:
        solid.box('collision', (mx, y + height / 2, mz), (length, height, thick), yaw=yaw)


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


def dharahara(detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    shapes = data['shapes']
    park = data['grounds'][str(PARK)]
    xs, zs = [p[0] for p in park], [p[1] for p in park]
    roads = world.near((min(xs), min(zs), max(xs), max(zs)), 20)
    if detail < 2:
        drape(b, 'paving', park, ground, 0.05, '#cf9d88', 3.0 if detail == 0 else 6.0, roads, 1.6, lambda i, j: 0.88 + 0.12 * chance(i // 2, j // 2))
    tower(b, hard, shapes[str(TOWER)], ground, detail)
    platform(b, hard, shapes[str(PLATFORM)], ground, detail)
    stump(b, hard, data, ground, detail)
    # The two curved walls east of the tower (mapped as buildings; what they are is not known).
    for key in ARCS:
        ring = shapes[str(key)]
        for a, c in zip(ring, ring[1:] + ring[:1]):
            wall(b, hard, a, c, ground, detail, 'stone', 0.9, 0.4, STONE)
    if detail == 0:
        # Trees along the park's edge, and then lamps and young trees round the tower: by eye.
        for a, c in zip(park, park[1:]):
            n = int(math.dist(a, c) / 11)
            for k in range(n):
                px, pz = a[0] + (c[0] - a[0]) * (k + 0.5) / n, a[1] + (c[1] - a[1]) * (k + 0.5) / n
                d = math.dist((px, pz), middle(park)) or 1
                p = (px + (middle(park)[0] - px) / d * 4, pz + (middle(park)[1] - pz) / d * 4)
                if clearance(p, roads) < 3 or not inside(p, park) or math.dist(p, middle(shapes[str(STUMP)])) < 17:
                    continue
                lists['trees'].append([round(p[0], 1), round(p[1], 1), round(0.9 + 0.4 * chance(p[1], p[0]), 2)])
                hard.box('collision', (p[0], ground(*p) + 1.2, p[1]), (0.45, 2.4, 0.45))
        for k in range(14):
            a = k * math.tau / 14
            x, z = -5209 + 26 * math.cos(a), -1165 + 24 * math.sin(a)
            if clearance((x, z), roads) < 2 or math.dist((x, z), middle(shapes[str(STUMP)])) < 17:
                continue
            y = ground(x, z)
            if k % 2:
                lists['trees'].append([round(x, 1), round(z, 1), 0.8])
                hard.box('collision', (x, y + 1.2, z), (0.4, 2.4, 0.4))
            else:
                b.tube('metal', (x, y, z), 0.1, 0.06, 4.2, 8, '#2c3036')
                b.blob('lamp', (x, y + 4.3, z), 0.22, '#fff3d0', seed=k, squash=0.7)
                hard.box('collision', (x, y + 1.2, z), (0.25, 2.4, 0.25))
    return b


def stand(b, solid, ring, ground, detail, main):
    """One roof of the pavilion, its white steps facing south over the field."""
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
    height = 9.0 if main else 5.2
    steps = 9 if main else 5
    for k in range(steps if detail < 2 else 1):
        d = deep * 0.75 / steps
        b.box('render', at(0, 0.28 + k * 0.42, deep * 0.4 - k * d), (wide * (0.55 if main else 0.92), 0.55 + 0.02, d), WHITE, yaw, skip=('bottom',))
    for s in (-wide / 2 + 0.3, -wide * 0.29, wide * 0.29, wide / 2 - 0.3) if main else (-wide / 2 + 0.3, 0, wide / 2 - 0.3):
        for f in (-deep / 2 + 0.3, deep / 2 - 0.3):
            b.box('paint', at(s, height / 2, f), (0.5 if main else 0.22, height, 0.5 if main else 0.22), GREEN, yaw)
            if detail == 0:
                solid.box('collision', at(s, 1.5, f), (0.6, 3.0, 0.6), yaw=yaw)
    b.box('render', at(0, height / 2, -deep / 2 + 0.15), (wide - 0.4, height, 0.3), GREEN if main else WHITE, yaw)
    if main:
        b.box('paint', at(0, height + 0.5, 0), (wide + 1.2, 1.0, deep + 1.0), GREEN, yaw)
        b.box('gilt', at(0, height + 1.12, 0), (wide + 1.4, 0.24, deep + 1.2), GILT, yaw)
        if detail < 2:
            b.box('metal', at(0, height + 3.2, deep / 2), (0.12, 4.2, 0.12), '#c8ccd0', yaw)
            b.face('cloth', [at(0.1, height + 4.0, deep / 2), at(2.2, height + 4.1, deep / 2), at(0.1, height + 5.3, deep / 2)], FLAG)
    else:
        # A shallow ridged roof of metal sheet.
        for side in (-1, 1):
            q = [at(-wide / 2 - 0.6, height, side * (deep / 2 + 0.7)), at(wide / 2 + 0.6, height, side * (deep / 2 + 0.7)), at(wide / 2 + 0.6, height + 1.1, 0), at(-wide / 2 - 0.6, height + 1.1, 0)]
            b.face('metal', q if side > 0 else list(reversed(q)), ROOF_GREY)
            b.face('metal', list(reversed(q)) if side > 0 else q, '#55595f')
    if detail == 0:
        # Green rail along the front.
        front = deep * 0.4 + deep * 0.75 / steps / 2 + 0.5
        b.box('paint', at(0, 1.05, front), (wide * 0.92, 0.08, 0.08), GREEN, yaw)
        for k in range(int(wide * 0.92 / 1.5) + 1):
            b.box('paint', at(-wide * 0.46 + k * 1.5, 0.55, front), (0.08, 1.05, 0.08), GREEN, yaw)
        solid.box('collision', at(0, 1.0, 0), (wide, 2.0, deep), yaw=yaw)


def railing(b, solid, ring, ground, detail, roads, keep_off):
    """A low white rail round a ground, open where roads run and at a gate every 70 m."""
    walked = 0
    for a, c in zip(ring, ring[1:] + ring[:1]):
        length = math.dist(a, c)
        n = max(1, int(length / 2.5))
        for k in range(n):
            p = (a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n)
            q = (a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n)
            walked += math.dist(p, q)
            mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if walked % 70 < 8 or min(clearance(p, roads), clearance(mid, roads), clearance(q, roads)) < 1.2 or keep_off(mid):
                continue
            yaw = math.atan2(-(q[1] - p[1]), q[0] - p[0])
            y = ground(*mid)
            span = math.dist(p, q)
            b.box('render', (mid[0], y + 0.18, mid[1]), (span, 0.36, 0.3), TRIM, yaw, skip=('bottom',))
            b.box('render', (mid[0], y + 1.12, mid[1]), (span, 0.14, 0.18), WHITE, yaw)
            if detail == 0:
                b.box('render', (p[0], ground(*p) + 0.6, p[1]), (0.26, 1.2, 0.26), WHITE, yaw, skip=('bottom',))
                for t in (0.33, 0.67):
                    sx, sz = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
                    b.box('render', (sx, ground(sx, sz) + 0.7, sz), (0.12, 0.72, 0.12), WHITE, yaw)
                solid.box('collision', (mid[0], y + 0.6, mid[1]), (span, 1.2, 0.3), yaw=yaw)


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


def tundikhel(detail, ground, solid, data, world, lists):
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

    if detail < 2:
        for ring in grounds:
            railing(b, hard, ring[:-1] if ring[0] == ring[-1] else ring, ground, detail, roads, near_stand)
        # Paths worn across the grass.
        for line in ([(-5025, -1360), (-4930, -1440), (-4830, -1550)], [(-5025, -1565), (-4910, -1470), (-4820, -1365)],
                     [(-5030, -1330), (-4920, -1230), (-4805, -1130)], [(-5040, -1545), (-4815, -1545)]):
            for a, c in zip(line, line[1:]):
                length = math.dist(a, c)
                n = int(length / 4)
                side = (-(c[1] - a[1]) / length * 1.3, (c[0] - a[0]) / length * 1.3)
                for i in range(n):
                    p = (a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n)
                    q = (a[0] + (c[0] - a[0]) * (i + 1) / n, a[1] + (c[1] - a[1]) * (i + 1) / n)
                    if clearance(p, roads) < 2:
                        continue
                    corners = [(p[0] - side[0], p[1] - side[1]), (q[0] - side[0], q[1] - side[1]), (q[0] + side[0], q[1] + side[1]), (p[0] + side[0], p[1] + side[1])]
                    b.face('concrete', [(cx, ground(cx, cz) + 0.06, cz) for cx, cz in reversed(corners)], '#c2ab86', uv=[(cx / 3, -cz / 3) for cx, cz in reversed(corners)])
    if detail == 0:
        # Big trees round the edges, a few metres in.
        for ring in grounds:
            cx, cz = middle(ring)
            for a, c in zip(ring, ring[1:]):
                n = int(math.dist(a, c) / 13)
                for k in range(n):
                    px, pz = a[0] + (c[0] - a[0]) * (k + 0.5) / n, a[1] + (c[1] - a[1]) * (k + 0.5) / n
                    d = math.dist((px, pz), (cx, cz)) or 1
                    p = (px + (cx - px) / d * 6, pz + (cz - pz) / d * 6)
                    if chance(px, pz) < 0.3 or clearance(p, roads) < 4 or near_stand(p) or not inside(p, ring):
                        continue
                    lists['trees'].append([round(p[0], 1), round(p[1], 1), round(1.2 + 0.7 * chance(pz, px), 2)])
                    hard.box('collision', (p[0], ground(*p) + 1.5, p[1]), (0.6, 3.0, 0.6))
    return b


def clears(data):
    """Ground where the generated town must leave no house."""
    return ([data['shapes'][str(k)] for k in (TOWER, PLATFORM, STUMP) + ARCS + STANDS]
            + [data['grounds'][str(k)] for k in GROUNDS + (MEMORIAL,)])
