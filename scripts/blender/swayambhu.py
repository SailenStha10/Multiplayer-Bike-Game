# Swayambhunath (स्वयम्भूनाथ), the stupa on its hill, and the eastern stairway.
#
# Measured (OpenStreetMap): the round 27 m base, the 26 m height of the spire, the two white tower
# temples (17 m), the hilltop precinct, the lines of the stairways and the wooded grounds. The hill
# itself is the valley's surveyed ground.
# ESTIMATED from photos (references/commons/swayambhu-*): the dome, the gilt work, colours, flags,
# the shrines and statues and where each small one stands. The two-tier temple is put north-west of
# the stupa, where the Harati temple is said to be; its outline was not picked out on the map.
# NOT SEEN: the back of the hill. The real summit is levelled in terraces; here one level terrace
# (src/shared/pads.json) carries the stupa and everything round it.
import math
from common import Build, chance, clearance, inside
from parks import lathe, disc
from boudha import Frame, eyes, chaitya, WHITE, TRIM, OCHRE, GILT, DARK_GILT, YELLOW, DARK, RED, GREEN, BLUE, FLAGS

STUPA, TOWERS, PRECINCT, HILL = 201223707, (115376623, 255752871), 115379177, 256548640
STAIRS = (24707651, 925755319, 1437106374, 135461252)
STONE, OLD_STONE, BRICK_RED, ROOF = '#c4bdb0', '#a8a195', '#9a3f30', '#c99a34'


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def footing(ground, x, z, r):
    """The level a building stands on: the highest ground under it, so the hill never swallows its foot."""
    return max([ground(x, z)] + [ground(x + r * math.cos(k * math.pi / 4), z + r * math.sin(k * math.pi / 4)) for k in range(8)])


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
    f = Frame(p[0], p[1], footing(ground, p[0], p[1], 1.5 * size))
    b.box('stone', (p[0], f.y - 0.9, p[1]), (2.5 * size, 2.0, 2.5 * size), OLD_STONE, skip=('bottom', 'top'))
    x, y, z = f.at(0, 0, 0)
    stone = [STONE, OLD_STONE, '#b3ab9d', '#978f82'][int(chance(int(x), int(z)) * 4)]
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
    """The great stupa: a ring of prayer wheels, the dome with its thrown saffron, the gilt cube with the
    eyes, a crest over each face, thirteen rings, and the parasol."""
    ring = data['grounds'][str(STUPA)][:-1]
    cx, cz = middle(ring)
    y = footing(ground, cx, cz, 13.5)
    f = Frame(cx, cz, y)
    sides = [96, 32, 20][detail]
    low = min(ground(cx + 13.5 * math.cos(k * math.pi / 8), cz + 13.5 * math.sin(k * math.pi / 8)) for k in range(16)) - y
    lathe(b, 'stone', cx, cz, [(13.9, y + low - 0.6), (13.9, y + 0.3)], sides, STONE)
    lathe(b, 'render', cx, cz, [(13.9, y + 0.3), (13.2, y + 0.32), (12.9, y + 0.34)], sides, TRIM)
    lathe(b, 'render', cx, cz, [(12.6, y + 0.3), (12.6, y + 1.75), (13.35, y + 1.8), (13.35, y + 2.0), (12.2, y + 2.15)], sides, TRIM)
    solid.tube('collision', (cx, y + low - 0.5, cz), 13.6, 13.6, 4 - low, 20)
    wheels = [96, 48, 0][detail]
    for k in range(wheels):
        a = k * math.tau / wheels
        ux, uz = math.cos(a), math.sin(a)
        if k % 8 == 0:
            b.box('stone', (cx + ux * 13.0, y + 1.05, cz + uz * 13.0), (0.34, 1.5, 0.5), OLD_STONE, math.pi / 2 - a)
        else:
            x, z = cx + ux * 13.0, cz + uz * 13.0
            lathe(b, 'gilt', x, z, [(0.05, y + 0.42), (0.2, y + 0.5), (0.22, y + 0.6), (0.22, y + 1.4), (0.2, y + 1.5), (0.05, y + 1.58)], 7 if detail == 0 else 5, GILT if k % 2 else '#b4602c')
    # The dome, whitewashed, with the saffron thrown over it in two rows of petals.
    R, H, rings, foot = 12.1, 8.3, [22, 8, 4][detail], 2.1
    def p(i, j, out=0.0):
        t = j / rings * math.pi / 2 * 0.9
        a = -i * math.tau / sides
        r = R * math.cos(t) ** 0.8 + out
        return (cx + r * math.cos(a), y + foot + H * math.sin(t) / math.sin(math.pi / 2 * 0.9), cz + r * math.sin(a))
    for j in range(rings):
        for i in range(sides):
            b.face('render', [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], '#efe8d4' if j == 0 else WHITE)
    # The saffron is thrown in overlapping arcs, thin at the foot and thick at the crown of each.
    if detail < 2:
        for low_h, tall_h, thick, count, shift in ((0.12, 0.34, 0.075, 12, 0), (0.3, 0.3, 0.06, 12, 0.5)):
            wave = lambda i: abs(math.sin((i / sides * count + shift) * math.pi)) ** 0.7
            for i in range(sides):
                w0, w1 = wave(i), wave(i + 1)
                a0, a1 = low_h + tall_h * w0, low_h + tall_h * w1
                t0, t1 = thick * (0.35 + 0.65 * w0), thick * (0.35 + 0.65 * w1)
                b.face('render', [p(i, a0 * rings, 0.05), p(i + 1, a1 * rings, 0.05), p(i + 1, (a1 + t1) * rings, 0.05), p(i, (a0 + t0) * rings, 0.05)], OCHRE)
    crown = foot + H
    lathe(b, 'render', cx, cz, [(4.4, y + crown - 0.6), (4.4, y + crown + 0.1), (4.1, y + crown + 0.35)], sides, TRIM)
    disc(b, 'render', cx, cz, y + crown + 0.35, 4.1, sides, WHITE)
    # The gilt cube, its eyes, the red cloth over them, and the crest standing over each face.
    half, base, tall = 3.0, crown + 0.3, 4.1
    for k in range(4):
        at = f.side(k)
        def plate(mat, pts, out, colour):
            b.face(mat, [at(u, base + h, half + out) for u, h in pts], colour)
        plate('gilt', [(-half, 0), (half, 0), (half, tall), (-half, tall)], 0, GILT)
        eyes(b, f, k, base - 0.1, half, 0.86)
        if detail < 2:
            # Raised borders of beaten metal.
            for u0, u1, h0, h1 in ((-half - 0.08, half + 0.08, 0, 0.32), (-half - 0.08, -half + 0.26, 0.32, 3.0), (half - 0.26, half + 0.08, 0.32, 3.0)):
                plate('gilt', [(u0, h0), (u1, h0), (u1, h1), (u0, h1)], 0.09, DARK_GILT)
            # The cloth hangs in swags between the corners.
            n = 12
            for i in range(n):
                u0, u1 = -half - 0.2 + (2 * half + 0.4) * i / n, -half - 0.2 + (2 * half + 0.4) * (i + 1) / n
                drop = lambda u: 3.05 - 0.34 * abs(math.sin((u + half + 0.2) / (2 * half + 0.4) * math.pi * 3))
                plate('cloth', [(u0, drop(u0)), (u1, drop(u1)), (u1, 3.62), (u0, 3.62)], 0.24, RED)
        plate('gilt', [(-half - 0.3, 3.6), (half + 0.3, 3.6), (half + 0.3, tall), (-half - 0.3, tall)], 0.3, YELLOW)
        # The five-sided crest, one plate before another, each with its seated figures.
        for scale, out, colour in ((1.0, 0.34, DARK_GILT), (0.86, 0.42, GILT)):
            crest = [(-3.1, 0), (3.1, 0), (3.0, 1.5), (2.1, 1.9), (1.5, 2.8), (0.6, 3.1), (0, 4.0), (-0.6, 3.1), (-1.5, 2.8), (-2.1, 1.9), (-3.0, 1.5)]
            pts = [(u * scale, tall - 0.1 + h * scale) for u, h in crest]
            plate('gilt', pts, out, colour)
            b.face('gilt', [at(u, base + h, half + out - 0.05) for u, h in reversed(pts)], '#8a6420')
        if detail == 0:
            for u, h, s in ((0, 0.7, 1.15), (-1.35, 0.55, 0.8), (1.35, 0.55, 0.8), (-2.25, 0.4, 0.6), (2.25, 0.4, 0.6)):
                q = tall - 0.1 + h
                plate('paint', [(u - 0.52 * s, q - 0.25), (u + 0.52 * s, q - 0.25), (u + 0.52 * s, q + 0.7 * s), (u, q + 1.15 * s), (u - 0.52 * s, q + 0.7 * s)], 0.45, '#7a2a1c')
                plate('gilt', [(u - 0.36 * s, q - 0.18), (u + 0.36 * s, q - 0.18), (u + 0.17 * s, q + 0.3 * s), (u + 0.16 * s, q + 0.7 * s), (u - 0.16 * s, q + 0.7 * s), (u - 0.17 * s, q + 0.3 * s)], 0.49, GILT)
            for i in range(9):
                u = -2.8 + i * 0.7
                q = at(u, base + 3.45, half + 0.4)
                b.box('gilt', q, (0.1, 0.34, 0.1), GILT)
    b.face('gilt', [f.at(-half, base + tall, half), f.at(half, base + tall, half), f.at(half, base + tall, -half), f.at(-half, base + tall, -half)], DARK_GILT)
    # Thirteen gilt rings, the parasol and the pinnacle, to the mapped 26 m.
    h = base + tall
    for i in range(13):
        r = 2.75 - i * 0.135
        lathe(b, 'gilt', cx, cz, [(r * 0.78, y + h), (r * 0.97, y + h + 0.1), (r, y + h + 0.2), (r * 0.98, y + h + 0.38), (r * 0.78, y + h + 0.5)], max(12, sides // 2), GILT)
        lathe(b, 'gilt', cx, cz, [(r * 0.76, y + h + 0.5), (r * 0.74, y + h + 0.58)], max(12, sides // 2), '#7a5418')
        h += 0.56
    n = max(10, sides // 3)
    for k in range(4 if detail < 2 else 0):
        # The struts that carry the parasol down past the rings.
        a = k * math.pi / 2 + math.pi / 4
        for i in range(6):
            r0, r1, h0, h1 = 3.0 - i * 0.26, 3.0 - (i + 1) * 0.26, base + tall + i * 1.25, base + tall + (i + 1) * 1.25
            q = [(cx + r * math.cos(a + w), y + v, cz + r * math.sin(a + w)) for r, v, w in ((r0, h0, 0.05), (r0, h0, -0.05), (r1, h1, -0.06), (r1, h1, 0.06))]
            b.face('gilt', q, DARK_GILT); b.face('gilt', q[::-1], DARK_GILT)
    lathe(b, 'cloth', cx, cz, [(1.95, y + h + 0.0), (1.95, y + h + 0.55)], n, YELLOW)
    lathe(b, 'cloth', cx, cz, [(1.95, y + h + 0.55), (1.95, y + h + 0.8)], n, RED)
    lathe(b, 'gilt', cx, cz, [(1.5, y + h + 0.1), (2.05, y + h + 0.8), (2.1, y + h + 1.05), (1.75, y + h + 1.5), (0.9, y + h + 1.85), (0.4, y + h + 2.0), (0.62, y + h + 2.4),
                              (0.14, y + h + 2.8), (0.3, y + h + 3.1), (0.02, y + h + 3.7)], n, GILT)
    top = h + 0.6
    # The gilt shrines set into the dome: four at the quarters, a fifth beside the eastern one.
    for k, a in enumerate((0.0, math.pi / 2, math.pi, -math.pi / 2, math.pi / 2 - 0.42)):
        d = (math.sin(a), math.cos(a))
        x, z = cx + d[0] * 12.3, cz + d[1] * 12.3
        def rel(u, v):
            return (x + math.cos(a) * u + d[0] * v, z - math.sin(a) * u + d[1] * v)
        b.box('stone', (x, y + 1.2, z), (3.6, 2.4, 2.4), STONE, a, skip=('bottom',))
        b.box('gilt', (x, y + 3.9, z), (2.7, 3.0, 1.5), DARK_GILT, a, skip=('bottom',))
        face = rel(0, 0.78)
        b.box('paint', (face[0], y + 3.6, face[1]), (1.35, 2.0, 0.06), DARK, a)
        for s in (-1, 1):
            q = rel(s * 0.95, 0.85)
            b.tube('gilt', (q[0], y + 2.4, q[1]), 0.13, 0.11, 2.7, 6, GILT)
        # A seated figure in the dark, and the arched plate over the door.
        q = rel(0, 0.84)
        b.box('gilt', (q[0], y + 3.1, q[1]), (0.75, 0.5, 0.08), GILT, a)
        b.box('gilt', (q[0], y + 3.6, q[1]), (0.4, 0.6, 0.08), GILT, a)
        arch = [(-1.15, 4.6), (1.15, 4.6), (0.95, 5.3), (0.4, 5.8), (0, 6.2), (-0.4, 5.8), (-0.95, 5.3)]
        b.face('gilt', [(rel(u, 0.98)[0], y + v, rel(u, 0.98)[1]) for u, v in arch], GILT)
        for i, (w, up) in enumerate(((3.5, 5.45), (2.5, 6.15), (1.6, 6.75))):
            b.box('gilt', (x, y + up, z), (w, 0.18, w * 0.62), GILT, a)
            b.box('gilt', (x, y + up + 0.32, z), (w * 0.62, 0.5, w * 0.4), DARK_GILT, a)
        lathe(b, 'gilt', x, z, [(0.42, y + 7.3), (0.46, y + 7.55), (0.14, y + 7.9), (0.2, y + 8.05), (0.02, y + 8.6)], 8, GILT)
    if detail < 2:
        step = 0.62 if detail == 0 else 2.4
        for k in range(12):
            a = k * math.tau / 12 + 0.2
            start = (cx + 1.7 * math.cos(a), y + top + 0.6, cz + 1.7 * math.sin(a))
            reach = 26 + 5 * chance(k, 7)
            ex, ez = cx + reach * math.cos(a), cz + reach * math.sin(a)
            end = (ex, ground(ex, ez) + 5.0, ez)
            count = int(math.dist(start, end) / step)
            def on(t):
                return tuple(start[i] + (end[i] - start[i]) * t - (2.6 * 4 * t * (1 - t) if i == 1 else 0) for i in range(3))
            for i in range(count):
                p0, p1 = on(i / count), on((i + 0.8) / count)
                b.face('cloth', [p0, p1, (p1[0], p1[1] - 0.5, p1[2]), (p0[0], p0[1] - 0.5, p0[2])], FLAGS[(i + k) % 5])
            b.tube('wood', (ex, ground(ex, ez), ez), 0.08, 0.05, 5.1, 5, '#6b5138')
    return (cx, cz)


def tower_temple(b, solid, ring, ground, detail):
    """A tall white shikhara with a gilt finial (Pratappur and Anantapur)."""
    cx, cz = middle(ring[:-1])
    y = footing(ground, cx, cz, 5.2)
    b.box('stone', (cx, y - 1.4, cz), (8.8, 3.2, 8.8), OLD_STONE)
    b.box('stone', (cx, y + 0.4, cz), (7.6, 1.2, 7.6), STONE)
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
    y = footing(ground, x, z, 5.6)
    b.box('stone', (x, y - 1.2, z), (9.6, 3.0, 9.6), OLD_STONE)
    b.box('stone', (x, y + 0.2, z), (8.4, 1.2, 8.4), STONE)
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
    y = footing(ground, x, z, 1.7)
    lathe(b, 'stone', x, z, [(1.7, y - 1.6), (1.7, y + 0.5), (1.4, y + 0.6), (1.4, y + 1.2), (1.6, y + 1.35)], 16, STONE)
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
    harati = (centre[0] - 15.5, centre[1] - 18)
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
            a, d = chance(k, 1) * math.tau, 17.5 + chance(k, 2) * 17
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
