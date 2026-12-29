# Pashupatinath (पशुपतिनाथ): the temple, the compound round it, the Bagmati's ghats and bridges, and the
# rows of shrines on the far bank.
#
# Measured (OpenStreetMap): every building outline; the temple's size, angle and roof tiers (roofs at
# 9 to 11.5 m and 14.5 to 19 m); the shrines of the eastern rows with their heights; the river's
# course; the two footbridges; the wooded hill.
# ESTIMATED from photos (references/commons/pashupatinath-*): colours, windows, roofs of the other
# buildings, the finial, the doors, the great bull's size and place, the ghats' steps and platforms.
# NOT MODELLED on purpose: cremations. The platforms are shown with stacked wood only.
import math
from common import Build, chance, clearance, inside
from parks import lathe, drape
from boudha import GILT, DARK_GILT, RED, DARK, WHITE, TRIM
from swayambhu import along, wall_piece, STONE, OLD_STONE

TEMPLE, LOWER_ROOF, CORE, UPPER_ROOF = 913170315, 1032558820, 1032559975, 1032559974
RIVER = 751466758
FOREST, PRECINCT = 80913713, 125634570
BRIDGES = (112664331, 37707651)
# The shrines in their rows on the east bank.
ROW = tuple(range(1032548353, 1032548364))
GROUP = (258616171, 258616175, 258616178, 258616183, 258616185, 258616192)
# The buildings of the compound and along the ghats.
HOUSES = (913170301, 913170302, 913170304, 913170305, 913170306, 913170307, 913170308, 913170309, 913170310,
          913170311, 913170312, 913170313, 913170316, 913170317, 913217394, 913217411, 913217412, 913217415,
          913217416, 913217414, 913217432, 913244097, 913244098, 913244101, 913244106, 913244107, 914378446,
          914378466, 253760757, 112664353, 340959831)
SMALL = (1094633491, 1094633492, 1094633493, 1094633496, 1368994740, 1368994741)

BRICK, RED_WASH, ROOF_RED, ROOF_TILE, COPPER = '#b4705a', '#a63a28', '#a2392c', '#9a5a44', '#c4962e'
ALL = (TEMPLE, LOWER_ROOF, CORE, UPPER_ROOF, RIVER, FOREST, PRECINCT) + BRIDGES + ROW + GROUP + HOUSES + SMALL


def outline(data, k):
    ring = [tuple(p) for p in data['grounds'][str(k)]]
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    # Anticlockwise from above, so that walls face outwards.
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) > 0:
        ring = ring[::-1]
    return ring


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def grown(ring, by):
    """The outline pushed out (or in) from its middle by so many metres."""
    cx, cz = middle(ring)
    out = []
    for x, z in ring:
        d = math.hypot(x - cx, z - cz) or 1
        t = max(0.05, (d + by) / d)
        out.append((cx + (x - cx) * t, cz + (z - cz) * t))
    return out


def edges(ring):
    return zip(ring, ring[1:] + ring[:1])


def walls(b, mat, ring, low, high, colour):
    for p, q in edges(ring):
        b.face(mat, [(p[0], low, p[1]), (q[0], low, q[1]), (q[0], high, q[1]), (p[0], high, p[1])], colour)


def slope(b, mat, outer, low, inner, high, colour, under='#4a2f22'):
    """A roof rising from one outline to a smaller one, with its underside."""
    for (p, q), (r, s) in zip(edges(outer), edges(inner)):
        b.face(mat, [(p[0], low, p[1]), (q[0], low, q[1]), (s[0], high, s[1]), (r[0], high, r[1])], colour)
        b.face('paint', [(p[0], low - 0.06, p[1]), (r[0], high - 0.3, r[1]), (s[0], high - 0.3, s[1]), (q[0], low - 0.06, q[1])], under)


def cap(b, mat, ring, y, colour):
    cx, cz = middle(ring)
    for p, q in edges(ring):
        b.face(mat, [(cx, y, cz), (p[0], y, p[1]), (q[0], y, q[1])], colour)


def solid_walls(solid, ring, low, high, roads):
    """What stops a walker: each wall, but never across a road."""
    for p, q in edges(ring):
        n = max(1, int(math.dist(p, q) / 1.5))
        for i in range(n):
            a = (p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)
            c = (p[0] + (q[0] - p[0]) * (i + 1) / n, p[1] + (q[1] - p[1]) * (i + 1) / n)
            mid = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
            if clearance(mid, roads) > 0.3 and math.dist(a, c) > 0.2:
                solid.box('collision', (mid[0], (low + high) / 2, mid[1]), (0.35, high - low, math.dist(a, c)), yaw=math.atan2(c[0] - a[0], c[1] - a[1]))


def openings(b, ring, y, floors, every, arched, frame):
    for p, q in edges(ring):
        length = math.dist(p, q)
        if length < 2:
            continue
        u = ((q[0] - p[0]) / length, (q[1] - p[1]) / length)
        nx, nz = -u[1], u[0]
        cx, cz = middle(ring)
        if (p[0] - cx) * nx + (p[1] - cz) * nz < 0:
            nx, nz = -nx, -nz
        yaw = math.atan2(-u[1], u[0])
        count = int(length / every)
        for i in range(count):
            d = (i + 0.5) * length / count
            x, z = p[0] + u[0] * d + nx * 0.04, p[1] + u[1] * d + nz * 0.04
            for f in range(floors):
                h = y + 0.5 + f * 3.0
                tall = 2.1 if f == 0 else 1.4
                b.box('wood' if frame == 'wood' else 'render', (x, h + tall / 2, z), (1.3, tall + 0.22, 0.08), '#5a3a2a' if frame == 'wood' else TRIM, yaw)
                b.box('paint', (x + nx * 0.03, h + tall / 2, z + nz * 0.03), (0.95, tall, 0.06), DARK, yaw)
                if arched and f == 0:
                    b.box('paint', (x + nx * 0.03, h + tall + 0.16, z + nz * 0.03), (0.62, 0.3, 0.06), DARK, yaw)


def house(b, solid, ring, ground, roads, k, detail):
    cx, cz = middle(ring)
    y = max(ground(cx, cz), sum(ground(*p) for p in ring) / len(ring))
    low = min(ground(*p) for p in ring) - 0.5
    size = max(math.dist(p, q) for p, q in edges(ring))
    look = k % 5
    mat, colour = [('brick', BRICK), ('render', WHITE), ('brick', BRICK), ('render', '#e6ddc8'), ('render', RED_WASH)][look]
    floors = 1 if size < 9 else 2 + (k % 2 if size > 15 else 0)
    high = y + 3.0 * floors + 0.4
    walls(b, mat, ring, low, high, colour)
    for h in [y + 3.0 * f for f in range(1, floors + 1)]:
        walls(b, 'render', grown(ring, 0.12), h - 0.06, h + 0.14, TRIM)
    if detail == 0:
        openings(b, ring, y, floors, 2.4, look in (1, 3), 'wood' if mat == 'brick' else 'render')
    roof, tint = 'tiles', [ROOF_TILE, ROOF_RED, ROOF_TILE, ROOF_RED, ROOF_TILE][look]
    eave, ridge = grown(ring, 0.9), grown(ring, -min(3.0, size * 0.28))
    slope(b, roof, eave, high, ridge, high + min(2.4, 0.9 + size * 0.07), tint)
    cap(b, roof, ridge, high + min(2.4, 0.9 + size * 0.07), tint)
    solid_walls(solid, ring, low, high, roads)


def finial(b, x, z, y, size):
    lathe(b, 'gilt', x, z, [(0.9 * size, y), (1.0 * size, y + 0.35 * size), (0.45 * size, y + 0.8 * size), (0.65 * size, y + 1.3 * size),
                            (0.2 * size, y + 1.8 * size), (0.38 * size, y + 2.2 * size), (0.08 * size, y + 2.8 * size), (0.02, y + 3.6 * size)], 12, GILT)


def temple(b, solid, data, ground, roads, detail):
    """Two gilded roofs over a square shrine, with a silver door on every side."""
    base = outline(data, TEMPLE)
    lower, core, upper = (outline(data, k) for k in (LOWER_ROOF, CORE, UPPER_ROOF))
    cx, cz = middle(core)
    y = ground(cx, cz)
    low = min(ground(*p) for p in base) - 0.5
    # The stepped stone floor.
    for i, by in enumerate((2.0, 1.0, 0.0)):
        ring = grown(base, by - 1.0)
        walls(b, 'stone', ring, low, y + 0.25 * (i + 1), OLD_STONE)
        cap(b, 'stone', ring, y + 0.25 * (i + 1), STONE)
    floor = y + 0.75
    shrine = grown(lower, -4.5)
    walls(b, 'render', shrine, floor, y + 9.4, '#8a3322')
    walls(b, 'gilt', grown(shrine, 0.1), y + 6.6, y + 7.2, DARK_GILT)
    solid_walls(solid, shrine, floor - 1, y + 8, roads)
    for p, q in edges(shrine):
        length = math.dist(p, q)
        u = ((q[0] - p[0]) / length, (q[1] - p[1]) / length)
        nx, nz = (p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cz
        n = math.hypot(nx, nz)
        nx, nz = nx / n, nz / n
        yaw = math.atan2(-u[1], u[0])
        mx, mz = (p[0] + q[0]) / 2 + nx * 0.06, (p[1] + q[1]) / 2 + nz * 0.06
        b.box('gilt', (mx, floor + 2.0, mz), (3.6, 4.0, 0.16), DARK_GILT, yaw)
        b.box('metal', (mx + nx * 0.09, floor + 1.7, mz + nz * 0.09), (2.4, 3.3, 0.1), '#c9ccd0', yaw)
        b.box('paint', (mx + nx * 0.16, floor + 1.4, mz + nz * 0.16), (1.1, 2.6, 0.04), DARK, yaw)
        b.box('gilt', (mx + nx * 0.2, floor + 4.3, mz + nz * 0.2), (4.2, 0.7, 0.3), GILT, yaw)
        if detail == 0:
            for s in (-0.38, -0.2, 0.2, 0.38):
                sx, sz = p[0] + (q[0] - p[0]) * (0.5 + s), p[1] + (q[1] - p[1]) * (0.5 + s)
                b.box('paint', (sx + nx * 0.08, floor + 2.4, sz + nz * 0.08), (1.0, 2.2, 0.1), '#3a2a22', yaw)
                b.box('gilt', (sx + nx * 0.14, floor + 3.7, sz + nz * 0.14), (1.3, 0.25, 0.2), DARK_GILT, yaw)
    # The two roofs, their fringes and the struts under them.
    for ring, low_at, high_at, neck in ((lower, 9.0, 11.6, grown(core, 0.2)), (upper, 14.5, 19.0, grown(core, -4.6))):
        slope(b, 'gilt', ring, y + low_at, neck, y + high_at, COPPER, '#5a2c1c')
        cap(b, 'gilt', neck, y + high_at, DARK_GILT)
        walls(b, 'gilt', ring, y + low_at - 0.35, y + low_at, DARK_GILT)
        walls(b, 'cloth', grown(ring, 0.02), y + low_at - 0.75, y + low_at - 0.35, RED)
        if detail == 0:
            for p, q in edges(ring):
                n = max(2, int(math.dist(p, q) / 2.0))
                for i in range(n):
                    e = (p[0] + (q[0] - p[0]) * (i + 0.5) / n, p[1] + (q[1] - p[1]) * (i + 0.5) / n)
                    d = math.hypot(e[0] - cx, e[1] - cz)
                    inner = (cx + (e[0] - cx) * (1 - 3.0 / d), cz + (e[1] - cz) * (1 - 3.0 / d))
                    u = ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q))
                    a, c = (e[0] - u[0] * 0.14, e[1] - u[1] * 0.14), (e[0] + u[0] * 0.14, e[1] + u[1] * 0.14)
                    pts = [(inner[0], y + low_at - 2.4, inner[1]), (c[0], y + low_at - 0.2, c[1]), (a[0], y + low_at - 0.2, a[1])]
                    b.face('wood', pts, '#6a4630')
                    b.face('wood', pts[::-1], '#6a4630')
    neck = grown(core, -1.2)
    walls(b, 'render', neck, y + 11.6, y + 15.0, '#8a3322')
    walls(b, 'gilt', grown(neck, 0.08), y + 13.2, y + 13.6, DARK_GILT)
    finial(b, cx, cz, y + 19.0, 1.3)
    return (cx, cz), shrine


def bull(b, solid, x, z, yaw, ground):
    """The great gilt Nandi, kneeling, its head to the temple."""
    y = ground(x, z)
    f = (math.sin(yaw), math.cos(yaw))
    def at(d, h):
        return (x + f[0] * d, y + h, z + f[1] * d)
    b.box('stone', (x, y + 0.5, z), (3.4, 1.4, 5.4), STONE, yaw, skip=('bottom',))
    b.blob('gilt', at(-0.6, 2.2), 1.45, GILT, seed=1, squash=0.8)
    b.blob('gilt', at(0.7, 2.3), 1.25, GILT, seed=2, squash=0.9)
    b.blob('gilt', at(1.0, 3.1), 0.7, GILT, seed=3, squash=1.1)
    b.blob('gilt', at(1.9, 3.5), 0.66, GILT, seed=4, squash=0.95)
    b.box('gilt', at(2.45, 3.3), (0.55, 0.5, 0.7), DARK_GILT, yaw)
    for s in (-1, 1):
        b.box('gilt', (x + f[0] * 1.8 + f[1] * 0.45 * s, y + 4.15, z + f[1] * 1.8 - f[0] * 0.45 * s), (0.14, 0.55, 0.14), DARK_GILT, yaw)
        b.box('gilt', (x + f[0] * 1.2 + f[1] * 0.9 * s, y + 1.5, z + f[1] * 1.2 - f[0] * 0.9 * s), (0.5, 0.45, 1.8), DARK_GILT, yaw)
    solid.box('collision', (x, y + 1.6, z), (3.4, 3.4, 5.4), yaw=yaw)


def shikhara(b, solid, ring, ground, detail, high, tiers):
    """One of the shrines of the rows: a dark stone cell, stepped white roofs and a gilt finial."""
    cx, cz = middle(ring)
    y = ground(cx, cz)
    low = min(ground(*p) for p in ring) - 0.4
    plinth = grown(ring, 0.5)
    walls(b, 'stone', plinth, low, y + 0.5, OLD_STONE)
    cap(b, 'stone', plinth, y + 0.5, STONE)
    cell = grown(ring, -0.5)
    walls(b, 'stone', cell, y + 0.5, y + 4.0, '#8f887c')
    walls(b, 'render', grown(cell, 0.2), y + 3.75, y + 4.1, TRIM)
    if detail == 0:
        for p, q in edges(cell):
            length = math.dist(p, q)
            yaw = math.atan2(-(q[1] - p[1]), q[0] - p[0])
            mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            nx, nz = mx - cx, mz - cz
            n = math.hypot(nx, nz) or 1
            b.box('stone', (mx + nx / n * 0.05, y + 1.8, mz + nz / n * 0.05), (min(2.0, length * 0.5), 2.6, 0.1), '#c6beb0', yaw)
            b.box('paint', (mx + nx / n * 0.11, y + 1.6, mz + nz / n * 0.11), (min(1.1, length * 0.28), 2.0, 0.06), DARK, yaw)
    h, size = 4.1, 0.25
    step = (high - 4.1) / (tiers + 0.6)
    for i in range(tiers):
        eave, neck = grown(cell, size - i * 0.65), grown(cell, -0.45 - i * 0.65)
        slope(b, 'render', eave, y + h, neck, y + h + step * 0.75, '#dedbd2', '#b8b2a6')
        walls(b, 'render', neck, y + h + step * 0.75, y + h + step, WHITE)
        h += step
    top = grown(cell, -0.45 - (tiers - 1) * 0.65)
    cap(b, 'render', top, y + h, WHITE)
    lathe(b, 'render', cx, cz, [(1.0, y + h), (1.05, y + h + 0.35), (0.7, y + h + 0.75), (0.25, y + h + 0.95)], 10, WHITE)
    finial(b, cx, cz, y + h + 0.9, 0.4)
    solid.box('collision', (cx, y + 2, cz), (math.dist(cell[0], cell[1]), 4.5, math.dist(cell[1], cell[2 % len(cell)])),
              yaw=math.atan2(-(cell[1][1] - cell[0][1]), cell[1][0] - cell[0][0]))


def river_line(data):
    """The one stretch of the river that runs past the temple."""
    runs = [[]]
    for p in data['grounds'][str(RIVER)]:
        if -2360 < p[1] < -2040 and -1700 < p[0] < -1420:
            runs[-1].append(tuple(p))
        else:
            runs.append([])
    return max(runs, key=len)


def ghats(b, solid, data, ground, roads, detail):
    """Stone steps down to the water on both banks, and the platforms on the temple's side."""
    line = river_line(data)
    every = [3.0, 9.0, 24.0][detail]
    pts = [p for p, u in along(line, every)]
    dirs = [u for p, u in along(line, every)]
    for s in (-1, 1):
        for p, u, q, v in zip(pts, dirs, pts[1:], dirs[1:]):
            def bank(point, way, out):
                return (point[0] - way[1] * out * s, point[1] + way[0] * out * s)
            if clearance(bank(p, u, 9), roads) < 0.6 or clearance(bank(q, v, 9), roads) < 0.6:
                continue
            for i, (near, far) in enumerate(((7.0, 7.8), (7.8, 8.6), (8.6, 10.2))):
                corners = [bank(p, u, near), bank(q, v, near), bank(q, v, far), bank(p, u, far)]
                top = [(x, ground(x, z) + 0.08 + i * 0.11, z) for x, z in corners]
                if (top[1][0] - top[0][0]) * (top[2][2] - top[0][2]) - (top[1][2] - top[0][2]) * (top[2][0] - top[0][0]) > 0:
                    top, corners = top[::-1], corners[::-1]
                b.face('stone', top, [OLD_STONE, '#a19a8e', STONE][i])
                for a, c, ta, tc in zip(corners, corners[1:] + corners[:1], top, top[1:] + top[:1]):
                    b.face('stone', [(a[0], ground(*a) - 0.4, a[1]), (c[0], ground(*c) - 0.4, c[1]), tc, ta], OLD_STONE)
                # Low enough, tier by tier, to be walked up from either side.
                mid = bank(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), u, (near + far) / 2)
                solid.box('collision', (mid[0], ground(*mid) - 0.22 + i * 0.11, mid[1]), (far - near, 0.6, math.dist(p, q)), yaw=math.atan2(u[0], u[1]))
    # The platforms, out into the water below the temple, on the western bank.
    for k, (p, u) in enumerate(along(line, 9.0)):
        if not -2262 < p[1] < -2110:
            continue
        west = 1 if -u[1] < 0 else -1
        x, z = p[0] - u[1] * 6.4 * west, p[1] + u[0] * 6.4 * west
        if clearance((x, z), roads) < 2.5:
            continue
        y = ground(x, z)
        yaw = math.atan2(u[0], u[1])
        b.box('stone', (x, y + 0.35, z), (3.0, 1.1, 3.6), '#77716a', yaw, skip=('bottom',))
        b.box('stone', (x, y + 0.95, z), (3.3, 0.14, 3.9), '#8f887c', yaw)
        solid.box('collision', (x, y + 0.5, z), (3.0, 1.2, 3.6), yaw=yaw)
        if detail == 0 and k % 2 == 0:
            for layer in range(3):
                for i in range(4 - layer):
                    off = (i - (3 - layer) / 2) * 0.34
                    if layer % 2:
                        b.box('wood', (x + math.sin(yaw) * off, y + 1.12 + layer * 0.2, z + math.cos(yaw) * off), (1.8, 0.18, 0.2), '#8a6a48', yaw)
                    else:
                        b.box('wood', (x + math.cos(yaw) * off, y + 1.12 + layer * 0.2, z - math.sin(yaw) * off), (0.2, 0.18, 1.8), '#7a5c3e', yaw)


def bridge(b, solid, data, ground, k):
    a, c = [tuple(p) for p in data['grounds'][str(k)]][::len(data['grounds'][str(k)]) - 1]
    length = math.dist(a, c)
    u = ((c[0] - a[0]) / length, (c[1] - a[1]) / length)
    yaw = math.atan2(u[0], u[1])
    n = int(length / 0.8)
    ya, yc = ground(*a), ground(a[0] + u[0] * length, a[1] + u[1] * length)
    def height(t):
        return ya + (yc - ya) * t + min(1.3, length * 0.09) * min(1.0, 4 * min(t, 1 - t)) + 0.05
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        x, z = a[0] + u[0] * length * (t0 + t1) / 2, a[1] + u[1] * length * (t0 + t1) / 2
        h = height((t0 + t1) / 2)
        b.box('stone', (x, h - 0.2, z), (3.4, 0.4, length / n + 0.02), '#a9a296', yaw)
        # Where the deck is all but on the ground there is nothing to stand on that the ground is not.
        if h - ground(x, z) > 0.08 and (t0 + t1) / 2 * length < length - 0.8:
            solid.box('collision', (x, h - 0.2, z), (3.4, 0.4, length / n + 0.02), yaw=yaw)
        # No rails at the very ends, where the road turns off.
        for s in (-1.62, 1.62) if 4.5 < (t0 + t1) / 2 * length < length - 4.5 else ():
            px, pz = x + u[1] * s, z - u[0] * s
            b.box('metal', (px, h + 0.5, pz), (0.07, 1.0, 0.07), '#3c4046', yaw)
            b.box('metal', (px, h + 1.0, pz), (0.08, 0.08, length / n + 0.04), '#3c4046', yaw)
            solid.box('collision', (px, h + 0.55, pz), (0.15, 1.1, length / n), yaw=yaw)


def pashupati(detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    roads = world.near((-1750, -2380, -1450, -2030), 30)
    drape(b, 'paving', compound(data), ground, 0.05, '#c59884', [8.0, 16.0, 24.0][detail], roads, 2.2)
    centre, shrine = temple(b, hard, data, ground, roads, detail)
    # Nandi kneels on the west side, facing in.
    west = min(edges(shrine), key=lambda e: e[0][0] + e[1][0])
    mx, mz = (west[0][0] + west[1][0]) / 2 - centre[0], (west[0][1] + west[1][1]) / 2 - centre[1]
    d = math.hypot(mx, mz)
    bull(b, hard, centre[0] + mx / d * 19, centre[1] + mz / d * 19, math.atan2(-mx, -mz), ground)
    for i, k in enumerate(HOUSES):
        house(b, hard, outline(data, k), ground, roads, i, detail)
    for k in SMALL if detail < 2 else ():
        shikhara(b, hard, outline(data, k), ground, detail, 6.0, 2)
    for k in ROW:
        shikhara(b, hard, outline(data, k), ground, detail, 8.0, 2)
    for k in GROUP:
        shikhara(b, hard, outline(data, k), ground, detail, 10.0, 3)
    ghats(b, hard, data, ground, roads, detail)
    for k in BRIDGES:
        bridge(b, hard, data, ground, k)
    if detail == 0:
        forest = outline(data, FOREST)
        line = [p for p, _ in along(river_line(data), 4.0)]
        built = [middle(outline(data, k)) for k in ROW + GROUP]
        xs, zs = [p[0] for p in forest], [p[1] for p in forest]
        for k in range(6000):
            p = (min(xs) + chance(k, 21) * (max(xs) - min(xs)), min(zs) + chance(k, 22) * (max(zs) - min(zs)))
            if not inside(p, forest) or clearance(p, roads) < 3.0 or any(math.dist(p, q) < 16 for q in line) or any(math.dist(p, q) < 12 for q in built):
                continue
            lists['trees'].append([round(p[0], 1), round(p[1], 1), round(1.2 + 1.1 * chance(k, 23), 2)])
            hard.box('collision', (p[0], ground(*p) + 1.5, p[1]), (0.6, 3.0, 0.6))
            if len(lists['trees']) >= 900:
                break
    lists['flocks'].append([round(centre[0] + 30, 1), round(centre[1] + 26, 1), 5, 45])
    return b


def compound(data):
    """The paved ground round the temple, as far as the river."""
    cx, cz = middle(outline(data, CORE))
    ring = [(cx + 62 * math.cos(k * math.pi / 12), cz + 62 * math.sin(k * math.pi / 12)) for k in range(24)]
    return ring + ring[:1]


def clears(data):
    """Ground where the generated town must leave no house."""
    out = [compound(data), grown(outline(data, TEMPLE), 3.0)] + [grown(outline(data, k), 2.0) for k in HOUSES + SMALL]
    for k in ROW + GROUP:
        out.append(grown(outline(data, k), 3.0))
    line = river_line(data)
    pts = along(line, 8.0)
    out.append([(p[0] - u[1] * 14, p[1] + u[0] * 14) for p, u in pts] + [(p[0] + u[1] * 14, p[1] - u[0] * 14) for p, u in pts[::-1]])
    return out
