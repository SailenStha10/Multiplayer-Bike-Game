# Swayambhunath (स्वयम्भूनाथ), the stupa on its hill, and the eastern stairway.
#
# Measured (OpenStreetMap): the round 27 m base, the 26 m height of the spire, the two white tower
# temples (17 m), the hilltop precinct, the lines of the stairways and the wooded grounds. The hill
# itself is the valley's surveyed ground.
# ESTIMATED from photos (references/commons/swayambhu-*): the dome, the gilt work, colours, flags,
# the shrines and statues and where each small one stands. The two-tier temple is put north-west of
# the stupa, where the Harati temple is said to be; its outline was not picked out on the map.
# NOT SEEN: the back of the hill. The real summit is levelled in terraces; here the paving follows
# the surveyed slope.
import math
from common import Build, chance, clearance, inside
from parks import lathe, disc
from boudha import Frame, eyes, chaitya, WHITE, TRIM, OCHRE, GILT, DARK_GILT, YELLOW, DARK, RED, GREEN, BLUE, FLAGS

STUPA, TOWERS, PRECINCT, HILL = 201223707, (115376623, 255752871), 115379177, 256548640
STAIRS = (24707651, 925755319, 1437106374, 135461252)
STONE, OLD_STONE, BRICK_RED, ROOF = '#b9b2a6', '#8d877d', '#9a3f30', '#c99a34'


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def along(line, every):
    """Points down a line, with the direction there."""
    out, carried = [], 0.0
    for a, c in zip(line, line[1:]):
        length = math.dist(a, c)
        if length < 0.01:
            continue
        u = ((c[0] - a[0]) / length, (c[1] - a[1]) / length)
        d = carried
        while d < length:
            out.append(((a[0] + u[0] * d, a[1] + u[1] * d), u))
            d += every
        carried = d - length
    return out


def band(line, half):
    """The outline of a strip either side of a line."""
    pts = along(line, 6.0) + [(tuple(line[-1]), along(line, 6.0)[-1][1])]
    left = [(p[0] - u[1] * half, p[1] + u[0] * half) for p, u in pts]
    right = [(p[0] + u[1] * half, p[1] - u[0] * half) for p, u in pts]
    return left + right[::-1]


def cut(ring, x, z, size):
    """The part of an outline that falls inside one square."""
    pts = list(ring)
    for axis, limit, sign in ((0, x, 1), (0, x + size, -1), (1, z, 1), (1, z + size, -1)):
        out = []
        for p, q in zip(pts, pts[1:] + pts[:1]):
            a, c = (p[axis] - limit) * sign, (q[axis] - limit) * sign
            if a >= 0:
                out.append(p)
            if (a >= 0) != (c >= 0):
                t = a / (a - c)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        pts = out
        if not pts:
            break
    return pts


def stairways(data):
    return [[tuple(p) for p in data['grounds'][str(k)]] for k in STAIRS]


def statue(b, x, y, z, yaw, seed):
    """A painted stone beast sitting on its block."""
    body = ['#4f6b4a', '#7a3a2c', '#d9d2c4', '#54606e'][seed % 4]
    b.box('stone', (x, y + 0.35, z), (0.9, 0.7, 1.3), STONE, yaw, skip=('bottom',))
    f = (math.sin(yaw), math.cos(yaw))
    b.blob('paint', (x - f[0] * 0.2, y + 1.05, z - f[1] * 0.2), 0.5, body, seed=seed, squash=0.95)
    b.blob('paint', (x + f[0] * 0.25, y + 1.3, z + f[1] * 0.25), 0.36, body, seed=seed + 1, squash=1.2)
    b.blob('paint', (x + f[0] * 0.42, y + 1.72, z + f[1] * 0.42), 0.27, body, seed=seed + 2, squash=1)
    b.box('paint', (x + f[0] * 0.3, y + 0.82, z + f[1] * 0.3), (0.5, 0.3, 0.14), RED, yaw)


def steps(b, solid, data, ground, world, detail):
    """The flights lie on the hillside: a tread every 0.7 m, rails, and beasts at intervals."""
    for n, line in enumerate(stairways(data)):
        half = 2.4 if n < 2 else 1.6
        tread = 0.7 if detail == 0 else 2.8
        xs, zs = [p[0] for p in line], [p[1] for p in line]
        roads = world.near((min(xs), min(zs), max(xs), max(zs)), 20)
        for i, (p, u) in enumerate(along(line, tread)):
            side = (-u[1] * half, u[0] * half)
            q = (p[0] + u[0] * tread, p[1] + u[1] * tread)
            if min(clearance(p, roads), clearance(q, roads)) < half + 0.3:
                continue
            high = max(ground(*p), ground(*q)) + 0.05
            if detail == 0:
                # Something to stand on, so feet meet the tread and not the slope under it.
                solid.box('collision', ((p[0] + q[0]) / 2, high - 0.3, (p[1] + q[1]) / 2), (2 * half, 0.6, tread), yaw=math.atan2(u[0], u[1]))
            corners = [(p[0] - side[0], p[1] - side[1]), (q[0] - side[0], q[1] - side[1]), (q[0] + side[0], q[1] + side[1]), (p[0] + side[0], p[1] + side[1])]
            top = [(x, high, z) for x, z in corners]
            area = (top[1][0] - top[0][0]) * (top[2][2] - top[0][2]) - (top[1][2] - top[0][2]) * (top[2][0] - top[0][0])
            if area > 0:
                top, corners = top[::-1], corners[::-1]
            tone = STONE if i % 2 else '#a9a296'
            b.face('stone', top, tone)
            for a, c in zip(corners, corners[1:] + corners[:1]):
                b.face('stone', [(a[0], ground(*a) - 0.6, a[1]), (c[0], ground(*c) - 0.6, c[1]), (c[0], high, c[1]), (a[0], high, a[1])], OLD_STONE)
        if detail == 2:
            continue
        for p, u in along(line, 3.0):
            y = ground(*p)
            b.box('metal', (p[0], y + 0.6, p[1]), (0.07, 1.0, 0.07), '#4a4d52')
            q = (p[0] + u[0] * 3, p[1] + u[1] * 3)
            b.face('metal', [(p[0], y + 1.05, p[1]), (q[0], ground(*q) + 1.05, q[1]), (q[0], ground(*q) + 1.14, q[1]), (p[0], y + 1.14, p[1])], '#4a4d52')
            b.face('metal', [(p[0], y + 1.14, p[1]), (q[0], ground(*q) + 1.14, q[1]), (q[0], ground(*q) + 1.05, q[1]), (p[0], y + 1.05, p[1])], '#4a4d52')
        if detail:
            continue
        for k, (p, u) in enumerate(along(line, 34.0)[1:]):
            yaw = math.atan2(-u[0], -u[1])  # looking down the hill
            for s in (-1, 1):
                x, z = p[0] - u[1] * (half + 0.9) * s, p[1] + u[0] * (half + 0.9) * s
                statue(b, x, ground(x, z), z, yaw, k + n)
                solid.box('collision', (x, ground(x, z) + 0.8, z), (1.0, 1.8, 1.3), yaw=yaw)


def wall_piece(b, solid, ground, a, c, thick, high, colour):
    """A length of wall that leans with the slope, with its coping."""
    length = math.dist(a, c)
    nx, nz = -(c[1] - a[1]) / length * thick / 2, (c[0] - a[0]) / length * thick / 2
    # Stands on whichever side of it is higher, so the hill never swallows it.
    ya, yc = (max(ground(p[0] + nx, p[1] + nz), ground(p[0] - nx, p[1] - nz)) for p in (a, c))
    def at(p, y, s):
        return (p[0] + nx * s, y, p[1] + nz * s)
    for s in (-1, 1):
        face = [at(a, ya - 0.5, s), at(c, yc - 0.5, s), at(c, yc + high, s), at(a, ya + high, s)]
        uv = [(0, -0.5 / 1.6), (length / 1.6, -0.5 / 1.6), (length / 1.6, high / 1.6), (0, high / 1.6)]
        b.face('stone', face if s > 0 else face[::-1], colour, uv=uv if s > 0 else uv[::-1])
    b.face('stone', [at(a, ya + high, 1), at(c, yc + high, 1), at(c, yc + high, -1), at(a, ya + high, -1)], '#cfc8ba')
    for p, y, flip in ((a, ya, False), (c, yc, True)):
        end = [at(p, y - 0.5, -1), at(p, y - 0.5, 1), at(p, y + high, 1), at(p, y + high, -1)]
        b.face('stone', end[::-1] if flip else end, colour)
    solid.box('collision', ((a[0] + c[0]) / 2, (ya + yc) / 2 + high / 2 - 0.2, (a[1] + c[1]) / 2), (thick, high + 0.4, length), yaw=math.atan2(c[0] - a[0], c[1] - a[1]))


def walls(b, solid, data, ground, world, precinct, detail):
    """The parapet round the summit and the low walls beside the flights, broken wherever a stair or road passes."""
    lines = [[p for p, _ in along(line, 1.0)] + [line[-1]] for line in stairways(data)]
    xs, zs = [p[0] for line in lines for p in line] + [p[0] for p in precinct], [p[1] for line in lines for p in line] + [p[1] for p in precinct]
    roads = world.near((min(xs), min(zs), max(xs), max(zs)), 20)
    every = 2.0 if detail == 0 else 6.0
    def near(p, room, but=-1):
        return any(k != but and min(math.dist(p, q) for q in line) < room for k, line in enumerate(lines))
    def run(line, thick, high, room, but):
        pts = [p for p, _ in along(line, every)] + [tuple(line[-1])]
        for a, c in zip(pts, pts[1:]):
            mid = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
            if math.dist(a, c) < 0.2 or near(mid, room, but) or clearance(mid, roads) < 1.4:
                continue
            tone = OLD_STONE if chance(int(a[0] * 3), int(a[1] * 3)) < 0.5 else '#a39c90'
            wall_piece(b, solid, ground, a, c, thick, high, tone)
    run(precinct + [precinct[0]], 0.6, 1.5, 4.2, -1)
    for n, line in enumerate(stairways(data)):
        half = (2.4 if n < 2 else 1.6) + 0.25
        normals = []
        for a, c in zip(line, line[1:]):
            length = math.dist(a, c) or 1
            normals.append((-(c[1] - a[1]) / length, (c[0] - a[0]) / length))
        for s in (-1, 1):
            side = []
            for i, p in enumerate(line):
                around = normals[max(0, i - 1):i + 1]
                nx, nz = sum(v[0] for v in around) / len(around), sum(v[1] for v in around) / len(around)
                side.append((p[0] + nx * half * s, p[1] + nz * half * s))
            run(side, 0.45, 0.95, half + 0.5, n)


def shrine(b, solid, p, size, kind, ground, detail):
    """One of the small stone shrines: a domed one, a tiered one or a tall ringed one."""
    f = Frame(p[0], p[1], ground(*p))
    x, y, z = f.at(0, 0, 0)
    stone = [STONE, OLD_STONE, '#a59d8f', '#7d776d'][int(chance(int(x), int(z)) * 4)]
    dome_colour = '#e4e0d6' if chance(int(z), int(x)) < 0.18 else stone
    n = 12 if detail == 0 else 7
    b.box('stone', (x, y + 0.05, z), (2.5 * size, 0.7 * size, 2.5 * size), OLD_STONE, skip=('bottom',))
    b.box('stone', (x, y + 0.6 * size, z), (2.0 * size, 0.5 * size, 2.0 * size), stone, skip=('bottom',))
    b.box('stone', (x, y + 1.3 * size, z), (1.5 * size, 1.0 * size, 1.5 * size), stone)
    b.box('stone', (x, y + 1.87 * size, z), (1.8 * size, 0.16 * size, 1.8 * size), '#cfc8ba')
    if detail == 0:
        # A niche on each face with its little seated figure, under a pointed hood.
        for k in range(4):
            c, s = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
            def at(u, h, out):
                return (x + (u * c + out * s) * size, y + h * size, z + (-u * s + out * c) * size)
            b.face('paint', [at(-0.42, 0.9, 0.76), at(0.42, 0.9, 0.76), at(0.42, 1.55, 0.76), at(0, 1.8, 0.76), at(-0.42, 1.55, 0.76)], '#2b2622')
            b.face('gilt' if chance(int(x) + k, int(z)) < 0.35 else 'stone', [at(-0.24, 0.95, 0.78), at(0.24, 0.95, 0.78), at(0.1, 1.25, 0.78), at(0.13, 1.45, 0.78), at(-0.13, 1.45, 0.78), at(-0.1, 1.25, 0.78)], '#c8bfae')
            for u0, h0, u1, h1 in ((-0.6, 1.5, 0, 2.15), (0, 2.15, 0.6, 1.5)):
                b.face('stone', [at(u0, h0, 0.8), at(u1, h1, 0.8), at(u1, h1 + 0.16, 0.8), at(u0, h0 + 0.16, 0.8)], '#cfc8ba')
    if kind == 0:
        lathe(b, 'stone', x, z, [(0.6 * size, y + 1.95 * size), (0.85 * size, y + 2.2 * size), (0.82 * size, y + 2.6 * size), (0.55 * size, y + 2.95 * size), (0.25 * size, y + 3.1 * size)], n, dome_colour)
        b.box('stone', (x, y + 3.3 * size, z), (0.55 * size, 0.4 * size, 0.55 * size), stone)
        top, rings = 3.5, 5
    elif kind == 1:
        h = 1.95
        for i, wide in enumerate((1.4, 1.15, 0.92, 0.7)):
            b.box('stone', (x, y + (h + 0.2) * size, z), (wide * size, 0.4 * size, wide * size), stone)
            b.box('stone', (x, y + (h + 0.45) * size, z), ((wide + 0.18) * size, 0.1 * size, (wide + 0.18) * size), '#cfc8ba')
            h += 0.5
        top, rings = h, 2
    else:
        lathe(b, 'stone', x, z, [(0.7 * size, y + 1.95 * size), (0.72 * size, y + 2.35 * size), (0.45 * size, y + 2.6 * size)], n, dome_colour)
        top, rings = 2.6, 9
    for i in range(rings if detail == 0 else 2):
        r = (0.36 - i * 0.025) * size
        h = y + (top + i * 0.19) * size
        lathe(b, 'stone', x, z, [(r * 0.6, h), (r, h + 0.05 * size), (r * 0.6, h + 0.18 * size)], 8, stone)
    h = y + (top + (rings if detail == 0 else 2) * 0.19) * size
    lathe(b, 'gilt' if chance(int(x * 2), int(z * 2)) < 0.3 else 'stone', x, z, [(0.2 * size, h), (0.07 * size, h + 0.25 * size), (0.15 * size, h + 0.4 * size), (0.02, h + 0.7 * size)], 8, GILT if chance(int(x * 2), int(z * 2)) < 0.3 else OLD_STONE)
    solid.box('collision', (x, y + 1.0, z), (2.3 * size, 2.4, 2.3 * size))


def stupa(b, solid, data, ground, detail):
    ring = data['grounds'][str(STUPA)][:-1]
    cx, cz = middle(ring)
    around = [ground(cx + 13.5 * math.cos(k * math.pi / 8), cz + 13.5 * math.sin(k * math.pi / 8)) for k in range(16)]
    y = sum(around) / len(around)
    f = Frame(cx, cz, y)
    sides = [64, 32, 20][detail]
    low = min(around) - y
    lathe(b, 'render', cx, cz, [(13.5, y + low - 0.5), (13.5, y + 0.9), (12.9, y + 1.1)], sides, TRIM)
    disc(b, 'render', cx, cz, y + 1.1, 12.9, sides, TRIM)
    solid.tube('collision', (cx, y + low - 0.5, cz), 13.5, 13.5, 4 - low, 20)
    # The dome, whitewashed, with the saffron thrown over it.
    R, H, rings = 11.2, 8.0, [12, 7, 4][detail]
    def p(i, j):
        t = j / rings * math.pi / 2 * 0.9
        a = -i * math.tau / sides
        r = R * math.cos(t) ** 0.85
        return (cx + r * math.cos(a), y + 1.1 + H * math.sin(t) / math.sin(math.pi / 2 * 0.9), cz + r * math.sin(a))
    for j in range(rings):
        for i in range(sides):
            h = (j + 0.5) / rings
            arc = 0.34 + 0.3 * abs(math.sin(i / sides * math.pi * 12))
            b.face('render', [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], OCHRE if arc - 0.16 < h < arc else WHITE)
    crown = 1.1 + H
    lathe(b, 'render', cx, cz, [(3.8, y + crown - 0.5), (3.8, y + crown + 0.3)], sides, TRIM)
    disc(b, 'render', cx, cz, y + crown + 0.3, 3.8, sides, WHITE)
    # The gilt cube, its eyes, and the crest standing over each face.
    half, base = 2.6, crown + 0.3
    for k in range(4):
        at = f.side(k)
        b.face('gilt', [at(-half, base, half), at(half, base, half), at(half, base + 3.4, half), at(-half, base + 3.4, half)], GILT)
        eyes(b, f, k, base - 0.15, half, 0.72)
        for h0, h1, colour, out in ((2.7, 3.2, RED, 0.2), (3.2, 3.45, YELLOW, 0.26)):
            b.face('cloth', [at(-half - out, base + h0, half + out), at(half + out, base + h0, half + out), at(half + out, base + h1, half + out), at(-half - out, base + h1, half + out)], colour)
        crest = [(-2.5, 3.5), (2.5, 3.5), (2.2, 4.6), (1.1, 5.0), (0, 6.3), (-1.1, 5.0), (-2.2, 4.6)]
        b.face('gilt', [at(u, base + h, half + 0.2) for u, h in crest], GILT)
        b.face('gilt', [at(u, base + h, half + 0.15) for u, h in reversed(crest)], DARK_GILT)
    b.face('gilt', [f.at(-half, base + 3.4, half), f.at(half, base + 3.4, half), f.at(half, base + 3.4, -half), f.at(-half, base + 3.4, -half)], DARK_GILT)
    # Thirteen gilt rings, the parasol and the pinnacle, to the mapped 26 m.
    h = base + 3.4
    for i in range(13):
        r = 2.35 - i * 0.11
        lathe(b, 'gilt', cx, cz, [(r * 0.8, y + h), (r, y + h + 0.16), (r, y + h + 0.42), (r * 0.8, y + h + 0.58)], max(12, sides // 2), GILT if i % 2 else DARK_GILT)
        h += 0.62
    n = max(10, sides // 3)
    lathe(b, 'cloth', cx, cz, [(1.75, y + h + 0.3), (1.75, y + h + 0.95)], n, RED)
    lathe(b, 'gilt', cx, cz, [(1.85, y + h + 0.95), (1.9, y + h + 1.2), (1.3, y + h + 1.8), (0.4, y + h + 2.1), (0.55, y + h + 2.5),
                              (0.12, y + h + 2.9), (0.26, y + h + 3.2), (0.02, y + h + 3.8)], n, GILT)
    top = h + 1.2
    # The five gilt shrines set into the dome.
    for k, a in enumerate((0.0, math.pi / 2, math.pi, -math.pi / 2, math.pi / 2 - 0.5)):
        yaw = a
        d = (math.sin(a), math.cos(a))
        x, z = cx + d[0] * 11.3, cz + d[1] * 11.3
        b.box('gilt', (x, y + 2.5, z), (2.4, 2.8, 1.0), DARK_GILT, yaw, skip=('bottom',))
        b.box('paint', (x + d[0] * 0.52, y + 2.3, z + d[1] * 0.52), (1.3, 1.9, 0.06), DARK, yaw)
        b.box('gilt', (x, y + 4.05, z), (3.0, 0.3, 1.4), GILT, yaw)
        b.box('gilt', (x, y + 4.5, z), (1.7, 0.6, 1.0), GILT, yaw)
        lathe(b, 'gilt', x, z, [(0.4, y + 4.8), (0.12, y + 5.4), (0.02, y + 5.8)], 8, GILT)
    if detail < 2:
        step = 0.75 if detail == 0 else 2.4
        for k in range(8):
            a = k * math.tau / 8 + 0.3
            start = (cx + 1.5 * math.cos(a), y + top + 1.0, cz + 1.5 * math.sin(a))
            ex, ez = cx + 27 * math.cos(a), cz + 27 * math.sin(a)
            end = (ex, ground(ex, ez) + 5.0, ez)
            count = int(math.dist(start, end) / step)
            def on(t):
                return tuple(start[i] + (end[i] - start[i]) * t - (2.4 * 4 * t * (1 - t) if i == 1 else 0) for i in range(3))
            for i in range(count):
                p0, p1 = on(i / count), on((i + 0.72) / count)
                b.face('cloth', [p0, p1, (p1[0], p1[1] - 0.55, p1[2]), (p0[0], p0[1] - 0.55, p0[2])], FLAGS[(i + k) % 5])
    return (cx, cz)


def tower_temple(b, solid, ring, ground, detail):
    """A tall white shikhara with a gilt finial (Pratappur and Anantapur)."""
    cx, cz = middle(ring[:-1])
    y = ground(cx, cz)
    b.box('stone', (cx, y - 0.1, cz), (7.6, 2.2, 7.6), STONE)
    b.box('render', (cx, y + 3.3, cz), (4.6, 4.6, 4.6), WHITE)
    for s in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        b.box('paint', (cx + s[0] * 2.32, y + 2.7, cz + s[1] * 2.32), (1.3 if s[0] == 0 else 0.06, 2.2, 0.06 if s[0] == 0 else 1.3), DARK)
        b.box('gilt', (cx + s[0] * 2.35, y + 4.1, cz + s[1] * 2.35), (1.9 if s[0] == 0 else 0.1, 0.5, 0.1 if s[0] == 0 else 1.9), DARK_GILT)
    b.box('render', (cx, y + 5.75, cz), (5.2, 0.35, 5.2), TRIM)
    lathe(b, 'render', cx, cz, [(3.0, y + 5.9), (2.9, y + 8.5), (2.4, y + 11.0), (1.6, y + 13.0), (0.9, y + 14.3), (1.15, y + 14.6), (1.15, y + 15.0), (0.5, y + 15.3)], 12 if detail == 0 else 8, WHITE)
    lathe(b, 'gilt', cx, cz, [(0.55, y + 15.3), (0.2, y + 16.0), (0.35, y + 16.3), (0.02, y + 17.2)], 8, GILT)
    solid.box('collision', (cx, y + 3, cz), (7.6, 7, 7.6))


def pagoda(b, solid, x, z, ground, detail):
    """Two gilt roofs over a red brick shrine."""
    y = ground(x, z)
    b.box('stone', (x, y, z), (8.4, 1.6, 8.4), STONE)
    b.box('brick', (x, y + 2.6, z), (5.2, 3.6, 5.2), '#c9b0a0')
    for s in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        b.box('paint', (x + s[0] * 2.62, y + 2.2, z + s[1] * 2.62), (1.7 if s[0] == 0 else 0.08, 2.4, 0.08 if s[0] == 0 else 1.7), '#4a2f22')
    for base, wide, narrow, rise in ((4.4, 4.6, 1.9, 1.6), (7.6, 3.2, 0.5, 1.7)):
        for k in range(4):
            c, s = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
            def at(u, h, out):
                return (x + u * c + out * s, y + h, z - u * s + out * c)
            b.face('gilt', [at(-wide, base, wide), at(wide, base, wide), at(narrow, base + rise, narrow), at(-narrow, base + rise, narrow)], ROOF)
            b.face('paint', [at(narrow, base - 0.05, narrow), at(wide, base - 0.05, wide), at(-wide, base - 0.05, wide), at(-narrow, base - 0.05, narrow)], '#4a2f22')
            b.face('cloth', [at(-wide, base - 0.4, wide), at(wide, base - 0.4, wide), at(wide, base, wide), at(-wide, base, wide)], BRICK_RED)
        if base < 5:
            b.box('brick', (x, y + 6.6, z), (3.6, 2.0, 3.6), '#c9b0a0')
    lathe(b, 'gilt', x, z, [(0.6, y + 9.3), (0.2, y + 9.9), (0.35, y + 10.2), (0.02, y + 11.0)], 8, GILT)
    solid.box('collision', (x, y + 2.5, z), (8.4, 5.5, 8.4))


def vajra(b, solid, x, z, ground, detail):
    """The great gilt thunderbolt on its drum at the head of the steps."""
    y = ground(x, z)
    lathe(b, 'stone', x, z, [(1.7, y - 0.4), (1.7, y + 0.5), (1.4, y + 0.6), (1.4, y + 1.2), (1.6, y + 1.35)], 16, STONE)
    disc(b, 'stone', x, z, y + 1.35, 1.6, 16, STONE)
    b.box('gilt', (x, y + 1.75, z), (3.6, 0.32, 0.32), GILT)
    b.blob('gilt', (x, y + 1.78, z), 0.55, GILT, seed=3, squash=0.9)
    for s in (-1, 1):
        for dy, dz in ((0.45, 0), (-0.25, 0), (0, 0.45), (0, -0.45)):
            b.box('gilt', (x + s * 1.35, y + 1.75 + dy, z + dz), (0.95, 0.14, 0.14), DARK_GILT)
        b.blob('gilt', (x + s * 1.95, y + 1.78, z), 0.24, GILT, seed=4, squash=1)
    solid.box('collision', (x, y + 1.0, z), (3.6, 2.4, 3.0))


def swayambhu(detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    precinct = [tuple(p) for p in data['grounds'][str(PRECINCT)]][:-1]
    xs, zs = [p[0] for p in precinct], [p[1] for p in precinct]
    # Flagstones over the hilltop, laid to the slope.
    def flag(x, z, size):
        pts = cut(precinct, x, z, size)
        if len(pts) < 3:
            return
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) > 0:
            pts = pts[::-1]
        b.face('stone', [(px, ground(px, pz) + 0.12, pz) for px, pz in pts], '#c3bcaf', uv=[(px / 2.2, -pz / 2.2) for px, pz in pts], shade=[0.86 + 0.14 * chance(int(x), int(z))] * len(pts))
    step = [2.5, 5.0, 10.0][detail]
    z = min(zs)
    while z < max(zs):
        x = min(xs)
        while x < max(xs):
            flag(x, z, step)
            x += step
        z += step
    centre = stupa(b, hard, data, ground, detail)
    towers = [data['grounds'][str(k)] for k in TOWERS]
    for ring in towers:
        tower_temple(b, hard, ring, ground, detail)
    harati = (centre[0] - 17, centre[1] - 19)
    pagoda(b, hard, *harati, ground, detail)
    east = stairways(data)[1][-1]
    vajra(b, hard, east[0] - 1.5, east[1] - 0.3, ground, detail)
    steps(b, hard, data, ground, world, detail)
    if detail < 2:
        walls(b, hard, data, ground, world, precinct, detail)
    paths = stairways(data)
    def near_stairs(p, room):
        return any(min(math.dist(p, q) for q, _ in along(line, 2.0)) < room for line in paths)
    if detail < 2:
        # Stone shrines crowded round the stupa.
        placed = []
        for k in range(900):
            a, d = chance(k, 1) * math.tau, 17 + chance(k, 2) * 19
            p = (centre[0] + d * math.cos(a), centre[1] + d * math.sin(a))
            size = 0.65 + 0.7 * chance(k, 3)
            if not inside(p, precinct) or near_stairs(p, 4.5) or math.dist(p, harati) < 8 or any(math.dist(p, middle(t)) < 7 for t in towers) or any(math.dist(p, o) < 2.9 for o in placed):
                continue
            placed.append(p)
            shrine(b, hard, p, size, int(chance(k, 4) * 3), ground, detail)
            if len(placed) >= 90:
                break
    if detail == 0:
        # The wooded hill.
        hill = [tuple(p) for p in data['grounds'][str(HILL)]][:-1]
        xs, zs = [p[0] for p in hill], [p[1] for p in hill]
        x0, x1, z0, z1 = max(min(xs), -7640), min(max(xs), -7060), max(min(zs), -2980), min(max(zs), -2540)
        roads = world.near((x0, z0, x1, z1), 20)
        edge = [p for p, _ in along(precinct + [precinct[0]], 2.0)]
        for k in range(9000):
            p = (x0 + chance(k, 11) * (x1 - x0), z0 + chance(k, 12) * (z1 - z0))
            if not inside(p, hill) or inside(p, precinct) or math.dist(p, centre) < 46 or clearance(p, roads) < 3.0 or near_stairs(p, 6.5) or any(math.dist(p, q) < 4.5 for q in edge):
                continue
            lists['trees'].append([round(p[0], 1), round(p[1], 1), round(1.2 + 1.1 * chance(k, 13), 2)])
            hard.box('collision', (p[0], ground(*p) + 1.5, p[1]), (0.6, 3.0, 0.6))
            if len(lists['trees']) >= 1500:
                break
    lists['flocks'].append([round(centre[0] + 16, 1), round(centre[1] + 6, 1), 4, 40])
    return b


def clears(data):
    """Ground where the generated town must leave no house."""
    out = [data['grounds'][str(k)] for k in (STUPA,) + TOWERS]
    out += [band(line, 6.0) for line in stairways(data)]
    cx, cz = middle(data['grounds'][str(STUPA)][:-1])
    out.append([[cx + 40 * math.cos(k * math.pi / 8), cz + 40 * math.sin(k * math.pi / 8)] for k in range(16)])
    return out
