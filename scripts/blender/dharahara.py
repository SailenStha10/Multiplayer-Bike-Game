# Dharahara and the park round it.
#
# Measured (OpenStreetMap): the tower's foot, its platform, the park's outline, the two curved pavilions
# and the Sundhara tap court.
# From photos (2021 to 2024, CREDITS.md): the gate between two ringed white drums, the pavilions' red
# tiles and timber round a fountain, the glass cone over the old tower's stump, the sunken stone terraces
# of Sundhara, the brick steps under the tower, the ticket counter, the red walls with black railings.
# ESTIMATED: every height but the tower's; where exactly the gate, counter, museum, lawns, lamps and trees
# stand. The map still draws the old tower's outline west of the new one, but photos from the gate show
# the glass cone in front of the tower, so the cone stands there.
import math
import campus
from campus import CREAM, board, compound, middle, mix2, standing
from common import Build, chance, clearance, inside, seg_distance
from facade import GLASS, Site, Wall, flag, flowers, norfolk, tree
from parks import DARK, PARK, PLATFORM, TOWER, WHITE, at_a_stop, disc, lathe, platform, tower

MAROON, CAP, TIMBER, TILE, GREY, RED = '#a8483a', '#efece4', '#5a3420', '#d8694a', '#c9c6bf', '#ffffff'
HUB, INNER, OUTER = (-5130.3, -1150.4), 9.1, 15.7
SPANS = ((math.radians(-152), math.radians(-4)), (math.radians(26), math.radians(171)))
CONE = (-5181.0, -1160.5, 7.4)
COURT = [(-5197.22, -1185.67), (-5167.86, -1180.1), (-5162.7, -1208.58), (-5191.8, -1214.07)]
FORE = [(-5113.5, -1130.5), (-5094.0, -1129.5), (-5090.5, -1150.0), (-5085.0, -1222.0), (-5095.0, -1219.5), (-5106.3, -1163.0)]
# Lawns with a brick kerb, by eye, in the open parts of the park.
LAWNS = [[(-5157, -1216), (-5134, -1212.5), (-5136, -1196.5), (-5159, -1200)], [(-5130, -1212), (-5106, -1208), (-5108, -1192), (-5132, -1195.5)],
         [(-5158, -1194.5), (-5136, -1191), (-5139, -1173.5), (-5160, -1175)], [(-5131, -1190), (-5108, -1187), (-5110, -1172), (-5133, -1171.5)],
         [(-5245, -1221), (-5226, -1218), (-5227, -1203), (-5247, -1204)], [(-5221, -1217), (-5203, -1214.5), (-5204, -1200), (-5222, -1201)],
         [(-5252, -1196), (-5236, -1195), (-5235, -1187), (-5253, -1187)], [(-5168, -1150), (-5152, -1145.5), (-5150.5, -1152.5), (-5167, -1156)]]
GATE_TURN = 0.0


def edge_at(park, z):
    """Where the park's east side lies at this z, and the way it runs there."""
    for a, c in zip(park, park[1:]):
        if a[0] > -5120 and c[0] > -5120 and min(a[1], c[1]) <= z <= max(a[1], c[1]):
            f = (z - a[1]) / (c[1] - a[1])
            l = math.dist(a, c)
            return (a[0] + (c[0] - a[0]) * f, z), ((c[0] - a[0]) / l, (c[1] - a[1]) / l)


def pavilion(b, hard, ground, a0, a1, detail):
    """A tiled roof on timber posts, bent round the fountain."""
    n = max(4, round((a1 - a0) / math.radians((7, 11, 20)[detail])))
    y = max(ground(HUB[0] + 12 * math.cos(a0 + (a1 - a0) * k / 8), HUB[1] + 12 * math.sin(a0 + (a1 - a0) * k / 8)) for k in range(9))
    at = lambda r, k, h: (HUB[0] + r * math.cos(a0 + (a1 - a0) * k / n), y + h, HUB[1] + r * math.sin(a0 + (a1 - a0) * k / n))
    lo, hi, mid = INNER - 0.9, OUTER + 0.9, (INNER + OUTER) / 2
    eave, ridge = 3.5, 5.7
    for k in range(n):
        # The roof comes down at both ends, as a hipped roof does.
        r0, r1 = (ridge if 0 < q < n else eave + 0.35 for q in (k, k + 1))
        m0, m1 = at(mid, k, r0), at(mid, k + 1, r1)
        s = [at(lo, k, eave), at(lo, k + 1, eave), at(hi, k, eave), at(hi, k + 1, eave)]
        u = k * 0.55
        b.face('tiles', [s[1], s[0], m0, m1], TILE, uv=[(u + 0.4, 0), (u, 0), (u, 1.5), (u + 0.4, 1.5)])
        b.face('tiles', [s[2], s[3], m1, m0], TILE, uv=[(u, 0), (u + 0.6, 0), (u + 0.6, 1.5), (u, 1.5)])
        # Carved boards along both eaves, and the boarded underside.
        for r, out in ((lo, False), (hi, True)):
            f = [at(r, k, eave - 0.42), at(r, k + 1, eave - 0.42), at(r, k + 1, eave + 0.02), at(r, k, eave + 0.02)]
            b.face('wood', f if out else f[::-1], '#8a4a26')
            b.face('wood', f[::-1] if out else f, TIMBER)
        b.face('wood', [at(lo, k, eave - 0.02), at(lo, k + 1, eave - 0.02), at(hi, k + 1, eave - 0.02), at(hi, k, eave - 0.02)], '#6b3f24')
        # The floor, one easy step up.
        b.face('stone', [at(INNER, k + 1, 0.16), at(INNER, k, 0.16), at(OUTER, k, 0.16), at(OUTER, k + 1, 0.16)], '#d6d1c6')
        for r, out in ((INNER, False), (OUTER, True)):
            f = [at(r, k, -0.4), at(r, k + 1, -0.4), at(r, k + 1, 0.16), at(r, k, 0.16)]
            b.face('brick', f if out else f[::-1], RED)
        if detail == 0:
            hard.face('collision', [at(INNER, k + 1, 0.16), at(INNER, k, 0.16), at(OUTER, k, 0.16), at(OUTER, k + 1, 0.16)])
    posts = max(4, round((a1 - a0) / math.radians(18)))
    for k in range(posts + 1):
        a = a0 + 0.05 + (a1 - a0 - 0.1) * k / posts
        c, s = math.cos(a), math.sin(a)
        for r, way in ((INNER + 0.45, -1), (OUTER - 0.45, 1)):
            x, z = HUB[0] + r * c, HUB[1] + r * s
            b.box('wood', (x, y + 1.65, z), (0.26, 3.2, 0.26), TIMBER, -a)
            if detail < 2:
                b.box('stone', (x, y + 0.3, z), (0.46, 0.34, 0.46), GREY, -a)
                b.box('wood', (x, y + 3.05, z), (1.1, 0.2, 0.3), '#7a4428', -a)
            if detail == 0:
                # A strut leaning out to the eave.
                w = Wall(b, (x - s * 0.06, z + c * 0.06), (x + s * 0.06, z - c * 0.06), y)
                p0, p1 = (x, y + 2.1, z), (x + c * way * 1.2, y + 3.3, z + s * way * 1.2)
                t = (-s * 0.07, c * 0.07)
                f = [(p0[0] - t[0], p0[1], p0[2] - t[1]), (p0[0] + t[0], p0[1], p0[2] + t[1]), (p1[0] + t[0], p1[1], p1[2] + t[1]), (p1[0] - t[0], p1[1], p1[2] - t[1])]
                b.face('wood', f, '#7a4428')
                b.face('wood', f[::-1], '#7a4428')
                hard.box('collision', (x, y + 1.4, z), (0.34, 2.8, 0.34), yaw=-a)
    for k in (n // 4, n // 2, 3 * n // 4) if detail < 2 else ():
        x, h, z = at(mid, k, ridge)
        lathe(b, 'gilt', x, z, [(0.24, h - 0.1), (0.3, h + 0.15), (0.12, h + 0.35), (0.18, h + 0.5), (0.02, h + 1.0)], 8, '#c9973a')


def fountain(b, hard, ground, lists, detail):
    x, z = HUB
    y, sides = ground(x, z), (40, 24, 12)[detail]
    lathe(b, 'stone', x, z, [(3.7, y - 0.4), (3.7, y + 0.5), (3.25, y + 0.5), (3.25, y + 0.1)], sides, '#d9d4c8')
    b.face('glass', [(x + 3.25 * math.cos(-k * math.tau / sides), y + 0.36, z + 3.25 * math.sin(-k * math.tau / sides)) for k in range(sides)], GLASS)
    lathe(b, 'stone', x, z, [(0.9, y + 0.3), (0.45, y + 0.9), (1.4, y + 1.25), (1.4, y + 1.35), (0.2, y + 1.3)], sides // 2, '#d9d4c8')
    if detail < 2:
        lathe(b, 'clear', x, z, [(0.12, y + 1.3), (0.06, y + 3.2)], 8, '#ffffff')
        for k in range(12):
            a = k * math.tau / 12
            q = [(x + r * math.cos(a), y + h, z + r * math.sin(a)) for r, h in ((2.9, 0.4), (2.5, 1.35), (1.9, 1.75), (1.3, 1.55))]
            for p, n in zip(q, q[1:]):
                e = (-math.sin(a) * 0.04, math.cos(a) * 0.04)
                b.face('clear', [(p[0] - e[0], p[1], p[2] - e[1]), (p[0] + e[0], p[1], p[2] + e[1]), (n[0] + e[0], n[1], n[2] + e[1]), (n[0] - e[0], n[1], n[2] - e[1])])
    if detail == 0:
        hard.tube('collision', (x, y - 0.4, z), 3.7, 3.7, 1.0, 16)
    # Four curved brick planters with small conifers, and a way between each two.
    for q in range(4):
        a0 = q * math.pi / 2 + math.radians(10 + 22)
        m, step = (6, 4, 2)[detail], math.radians(46)
        for k in range(m):
            t0, t1 = a0 + step * k / m, a0 + step * (k + 1) / m
            at = lambda r, t, h: (x + r * math.cos(t), y + h, z + r * math.sin(t))
            b.face('brick', [at(7.3, t0, -0.3), at(7.3, t1, -0.3), at(7.3, t1, 0.55), at(7.3, t0, 0.55)], RED)
            b.face('brick', [at(5.7, t1, -0.3), at(5.7, t0, -0.3), at(5.7, t0, 0.55), at(5.7, t1, 0.55)], RED)
            b.face('stone', [at(5.6, t1, 0.56), at(5.6, t0, 0.56), at(7.4, t0, 0.56), at(7.4, t1, 0.56)], '#d9d4c8')
            b.face('lawn', [at(6.0, t1, 0.58), at(6.0, t0, 0.58), at(7.0, t0, 0.58), at(7.0, t1, 0.58)])
            if detail == 0:
                p = at(6.5, (t0 + t1) / 2, 0.55)
                if k % 2 == 0:
                    norfolk(b, p[0], p[1], p[2], 2.2 + chance(q, k) * 0.8, detail, seed=q * 9 + k)
                else:
                    flowers(b, *p, 0.4, ('#f2c24a', '#e58ab0', '#f0eee6'), 12, q * 9 + k)
                hard.box('collision', at(6.5, (t0 + t1) / 2, 0.1), (1.7, 1.0, 0.95), yaw=-(t0 + t1) / 2)
        for t in (a0, a0 + step):
            c, s = math.cos(t), math.sin(t)
            b.box('brick', (x + 6.5 * c, y + 0.12, z + 6.5 * s), (1.6, 0.86, 0.1), RED, -t)


def cone(b, hard, ground, detail):
    """The old tower's stump, and the cone of glass and white steel built over it."""
    x, z, r = CONE
    y, n = ground(x, z), (16, 16, 8)[detail]
    lathe(b, 'stone', x, z, [(r + 0.5, y - 0.5), (r + 0.5, y + 0.7), (r, y + 0.7)], (32, 16, 8)[detail], '#d8d4ca')
    disc(b, 'stone', x, z, y + 0.5, r, 16, '#bdb8ac')
    top = [y + 4.2 + 2.2 * chance(k // 2, 7) for k in range(16)]
    ring = lambda q, h: [(x + q * math.cos(-k * math.tau / 16), h[k], z + q * math.sin(-k * math.tau / 16)) for k in range(16)]
    foot, outer, inner = ring(4.4, [y + 0.5] * 16), ring(4.1, top), ring(2.6, top)
    for k in range(16):
        m = (k + 1) % 16
        b.face('oldbrick', [foot[k], foot[m], outer[m], outer[k]], '#e8dcd0')
        b.face('oldbrick', [outer[k], outer[m], inner[m], inner[k]], '#c9b8a8')
    high, tip = 11.0, 0.7
    at = lambda k, f: (x + (r + (tip - r) * f) * math.cos(-k * math.tau / n), y + 0.7 + high * f, z + (r + (tip - r) * f) * math.sin(-k * math.tau / n))
    for k in range(n):
        f = [at(k, 0), at(k + 1, 0), at(k + 1, 1), at(k, 1)]
        b.face('clear', f)
        # White ribs up every edge, and rings across.
        a = -k * math.tau / n
        w = 0.11
        e = (-math.sin(a) * w, math.cos(a) * w)
        p, q = at(k, 0), at(k, 1)
        o = (math.cos(a) * 0.06, math.sin(a) * 0.06)
        g = [(p[0] + e[0] + o[0], p[1], p[2] + e[1] + o[1]), (p[0] - e[0] + o[0], p[1], p[2] - e[1] + o[1]), (q[0] - e[0] * 0.5 + o[0], q[1], q[2] - e[1] * 0.5 + o[1]), (q[0] + e[0] * 0.5 + o[0], q[1], q[2] + e[1] * 0.5 + o[1])]
        b.face('paint', g, '#f4f5f4')
        b.face('paint', g[::-1], '#dfe2e2')
        if detail < 2:
            for h in (0.0, 0.2, 0.4, 0.6, 0.8, 0.985):
                t = 0.009
                f = [at(k, h), at(k + 1, h), at(k + 1, h + t * 1.6), at(k, h + t * 1.6)]
                f = [(v[0] + (v[0] - x) * 0.008, v[1], v[2] + (v[2] - z) * 0.008) for v in f]
                b.face('paint', f, '#f4f5f4')
                b.face('paint', f[::-1], '#dfe2e2')
    lathe(b, 'paint', x, z, [(tip + 0.1, y + 11.6), (tip + 0.1, y + 11.9), (0.05, y + 12.6)], 8, '#f4f5f4')
    hard.tube('collision', (x, y - 0.4, z), r + 0.5, r - 0.6, 3.2, 16)


def sundhara(b, hard, ground, detail):
    """The old tap court: grey stone terraces going down to a floor with water and golden spouts."""
    c = middle(COURT)
    mix = lambda f: [(c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f) for p in COURT]
    top = max(ground(*p) for p in COURT) + 0.06
    floor = top - DEEP
    steps, wide = 5, 0.115
    stone = '#8f8c84'
    for k in range(steps):
        f0, f1 = 1 - k * wide, 1 - (k + 1) * wide
        y0, y1 = top - k * DEEP / steps, top - (k + 1) * DEEP / steps
        outer, inner = mix(f0), mix(f1)
        for i in range(4):
            j = (i + 1) % 4
            tone = stone if k % 2 else '#a39f95'
            # COURT runs anticlockwise from above when read in reverse.
            tread = [outer[i], outer[j], inner[j], inner[i]]
            up = [(p[0], y0, p[1]) for p in tread]
            area = sum(a[0] * d[1] - d[0] * a[1] for a, d in zip(tread, tread[1:] + tread[:1]))
            up = up if area < 0 else up[::-1]
            b.face('stone', up, tone)
            riser = [(inner[i][0], y1, inner[i][1]), (inner[j][0], y1, inner[j][1]), (inner[j][0], y0, inner[j][1]), (inner[i][0], y0, inner[i][1])]
            # Seen from the middle.
            a, d = inner[i], inner[j]
            n = (-(d[1] - a[1]), d[0] - a[0])
            facing = (c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] > 0
            b.face('stone', riser if facing else riser[::-1], '#7d7a72')
            if detail == 0:
                hard.face('collision', up)
                hard.face('collision', riser if facing else riser[::-1])
        # Moss and age: a darker course along each edge.
    if detail == 0:
        # The game's ground sags a little beside a dig: firm footing for some metres round the rim.
        n = 10
        for i in range(4):
            a, d, a2, d2 = COURT[i], COURT[(i + 1) % 4], mix(1.36)[i], mix(1.36)[(i + 1) % 4]
            for k in range(n):
                for r in range(2):
                    q = [mix2(mix2(a, d, u), mix2(a2, d2, u), v) for u, v in ((k / n, r / 2), ((k + 1) / n, r / 2), ((k + 1) / n, (r + 1) / 2), (k / n, (r + 1) / 2))]
                    g = [(x, ground(x, z) + 0.04, z) for x, z in q]
                    hard.face('collision', g)
                    hard.face('collision', g[::-1])
    inner = mix(1 - steps * wide)
    f = [(p[0], floor, p[1]) for p in inner]
    area = sum(a[0] * d[1] - d[0] * a[1] for a, d in zip(inner, inner[1:] + inner[:1]))
    f = f if area < 0 else f[::-1]
    b.face('stone', f, '#8a867c')
    if detail == 0:
        hard.face('collision', f)
    pool = [(p[0], floor + 0.05, p[1]) for p in mix(0.24)]
    b.face('glass', pool if area < 0 else pool[::-1], GLASS)
    # Stairs down the middle of the west and the east side: easy steps between low walls.
    n = 14
    for i in (0, 2):
        a, d = COURT[i], COURT[(i + 3) % 4]
        o, m = mix2(a, d, 0.5), None
        l = math.dist(o, c)
        e = ((c[0] - o[0]) / l, (c[1] - o[1]) / l)
        yaw = math.atan2(-e[1], e[0])
        run = l * steps * wide + 0.9
        for k in range(n):
            s = 0.2 + (k + 0.5) * run / n
            y = top - (k + 1) * DEEP / n
            b.box('stone', (o[0] + e[0] * s, (y + floor) / 2 - 0.1, o[1] + e[1] * s), (run / n + 0.02, y - floor + 0.2, 3.0), '#aba79c' if k % 2 else '#9b978d', yaw, skip=('bottom',))
        if detail == 0:
            t = (-e[1] * 1.5, e[0] * 1.5)
            p, q = (o[0] + e[0] * 0.1, o[1] + e[1] * 0.1), (o[0] + e[0] * (run + 0.2), o[1] + e[1] * (run + 0.2))
            r = [(p[0] - t[0], top + 0.02, p[1] - t[1]), (p[0] + t[0], top + 0.02, p[1] + t[1]), (q[0] + t[0], floor + 0.02, q[1] + t[1]), (q[0] - t[0], floor + 0.02, q[1] - t[1])]
            hard.face('collision', r)
            hard.face('collision', r[::-1])
        for side in (-1, 1):
            t = (-e[1] * 1.7 * side, e[0] * 1.7 * side)
            for k in range(4):
                s = (k + 0.5) * run / 4
                y = top - k * DEEP / 4 + 0.35
                b.box('stone', (o[0] + e[0] * s + t[0], (y + floor) / 2, o[1] + e[1] * s + t[1]), (run / 4, y - floor, 0.4), '#86837a', yaw, skip=('bottom',))
    # The golden spouts in the north wall, each under a carved niche.
    a, d = mix(1 - steps * wide)[2:4]
    if detail < 2:
        w = Wall(b, a, d, floor)
        if (c[0] - a[0]) * w.n[0] + (c[1] - a[1]) * w.n[1] < 0:
            w = Wall(b, d, a, floor)
        for u in (0.25, 0.5, 0.75):
            u *= w.length
            w.slab('stone', u - 0.7, u + 0.7, 0, 1.9 if u == 0.5 * w.length else 1.5, 0.18, '#a9a59a')
            w.slab('stone', u - 0.35, u + 0.35, 0.1, 0.55, 0.7, '#6f6c64')
            w.slab('gilt', u - 0.09, u + 0.09, 0.95, 1.12, 0.75, '#d3a62c')
            w.quad('clear', u - 0.05, u + 0.05, 0.3, 0.95, 0.72, '#ffffff')
    # A stone rail round the top, open where the stairs go down.
    for i in range(4):
        a, d = COURT[i], COURT[(i + 1) % 4]
        n = round(math.dist(a, d) / 2.4)
        yaw = math.atan2(-(d[1] - a[1]), d[0] - a[0])
        for k in range(n):
            f = (k + 0.5) / n
            if i in (1, 3) and abs(f - 0.5) * math.dist(a, d) < 2.6:
                continue
            p = mix2(a, d, f)
            b.box('stone', (p[0], top + 0.42, p[1]), (math.dist(a, d) / n, 0.84, 0.3), '#a29e94', yaw, skip=('bottom',))
            if detail < 2:
                b.box('stone', (p[0], top + 0.9, p[1]), (math.dist(a, d) / n + 0.02, 0.12, 0.44), '#bdb9ae', yaw)
            if detail == 0:
                hard.box('collision', (p[0], top + 0.45, p[1]), (math.dist(a, d) / n, 1.0, 0.34), yaw=yaw)
    p = mix2(COURT[0], COURT[1], 0.5)
    standing(b, hard, ground, p[0] + 0.3, p[1] + 1.4, math.atan2(p[0] - c[0], p[1] - c[1]), 2.6, 0.9, '#5a3420', [('sundhara', 0.55, '#f3d34a')], detail, 0.8)


DEEP = 3.0


def railings(b, hard, ground, runs, detail):
    """Dark red walls with white-capped piers and black iron bars between."""
    for i, (p, q) in enumerate(runs):
        m, l, yaw = mix2(p, q, 0.5), math.dist(p, q), math.atan2(-(q[1] - p[1]), q[0] - p[0])
        low, y = min(ground(*p), ground(*q)) - 0.35, max(ground(*p), ground(*q))
        b.box('render', (m[0], (low + y + 0.85) / 2, m[1]), (l + 0.05, y + 0.85 - low, 0.3), MAROON, yaw, skip=('bottom',))
        if detail < 2:
            b.box('render', (m[0], y + 0.9, m[1]), (l + 0.05, 0.12, 0.44), CAP, yaw)
            for h in (1.15, 2.05):
                b.box('metal', (m[0], y + h, m[1]), (l, 0.05, 0.05), DARK, yaw)
        else:
            b.box('metal', (m[0], y + 1.6, m[1]), (l, 0.7, 0.02), DARK, yaw)
        if detail == 0:
            k = max(2, round(l / 0.24))
            for j in range(k):
                r = mix2(p, q, (j + 0.5) / k)
                b.box('metal', (r[0], y + 1.6, r[1]), (0.035, 1.35, 0.035), DARK, yaw, skip=('bottom', 'top'))
            hard.box('collision', (m[0], (low + y + 2.2) / 2, m[1]), (l + 0.1, y + 2.2 - low, 0.36), yaw=yaw)
        if detail < 2 and i % 2 == 0:
            b.box('render', (p[0], (low + y + 2.35) / 2, p[1]), (0.62, y + 2.35 - low, 0.62), MAROON, yaw, skip=('bottom',))
            b.box('render', (p[0], y + 2.43, p[1]), (0.86, 0.18, 0.86), CAP, yaw)


def way_in(b, hard, ground, at, e, detail):
    """The gate: a dark hipped roof on white piers over iron leaves, between two ringed white drums."""
    n, yaw, y = (-e[1], e[0]), math.atan2(-e[1], e[0]), ground(*at)
    p = lambda u, v=0.0: (at[0] + e[0] * u + n[0] * v, at[1] + e[1] * u + n[1] * v)
    for side in (-1, 1):
        x, z = p(side * 6.4)
        lathe(b, 'render', x, z, [(1.35, y - 0.4), (1.35, y + 0.25), (1.18, y + 0.35), (1.02, y + 5.1), (1.3, y + 5.25), (1.3, y + 5.6), (1.1, y + 5.6)], (28, 16, 8)[detail], WHITE)
        disc(b, 'render', x, z, y + 5.6, 1.12, (28, 16, 8)[detail], WHITE)
        if detail < 2:
            for h in (1.3, 2.4, 3.5, 4.5):
                r = 1.18 - 0.16 * h / 5.1
                lathe(b, 'render', x, z, [(r, y + h - 0.12), (r + 0.1, y + h), (r, y + h + 0.12)], (28, 16)[detail], '#dcd8cd')
        if detail == 0:
            hard.tube('collision', (x, y - 0.4, z), 1.35, 1.2, 5, 10)
        x, z = p(side * 3.1)
        b.box('render', (x, y + 1.7, z), (0.6, 4.0, 0.6), WHITE, yaw, skip=('bottom',))
        b.box('render', (x, y + 3.75, z), (0.85, 0.16, 0.85), CAP, yaw)
        if detail == 0:
            hard.box('collision', (x, y + 1.7, z), (0.6, 4.0, 0.6), yaw=yaw)
        # A leaf folded back, and the fixed railing out to the drum.
        for k in range(12 if detail == 0 else 4):
            f = 0.4 + k * 2.5 / (12 if detail == 0 else 4)
            q = p(side * 2.75, -f)
            b.box('metal', (q[0], y + 1.45, q[1]), (0.05, 2.7, 0.05), DARK, yaw)
        for h in (0.2, 1.4, 2.7):
            q = p(side * 2.75, -1.7)
            b.box('metal', (q[0], y + h, q[1]), (0.06, 0.07, 2.7), DARK, yaw)
        for k in range(9 if detail == 0 else 3):
            q = p(side * (3.6 + (k + 0.5) * 1.7 / (9 if detail == 0 else 3)))
            b.box('metal', (q[0], y + 1.45, q[1]), (0.05, 2.7, 0.05), DARK, yaw)
        q = p(side * 4.4)
        b.box('metal', (q[0], y + 2.75, q[1]), (1.9, 0.08, 0.06), DARK, yaw)
        if detail == 0:
            hard.box('collision', (q[0], y + 1.4, q[1]), (1.9, 3, 0.2), yaw=yaw)
    # The little roof over the way.
    s = Site(b, hard, ground, at, math.atan2(e[1], e[0]), detail)
    s.hip(-3.6, 3.6, -1.1, 1.1, y + 4.0, 1.25, 0.35, '#5c5450', '#3a2c26')
    w0, w1 = p(-3.4, 0.6), p(3.4, 0.6)
    for a, c in ((p(-3.4, 1.45), p(3.4, 1.45)), (p(3.4, -1.45), p(-3.4, -1.45))):
        w = Wall(b, a, c, y + 3.0)
        board(w, w.length / 2, 0.05, 5.2, 0.95, 0.06, '#7c2418', [('dharahara', 0.52, '#ffffff'), ('dharaharaEn', 0.3, '#f3d34a')], detail)
        for u in (0.9, w.length - 0.9):
            x, h, z = w.at(u, 0.9, 0)
            b.box('metal', (x, h + 0.2, z), (0.06, 0.5, 0.06), DARK, yaw)


def hut(b, hard, ground, x, z, angle, long, deep, high, detail, keys, windows, lattice=True):
    """A low brick building with white piers and a flat white-edged roof."""
    s = Site(b, hard, ground, (x, z), angle, detail)
    walls, y = s.block(-long / 2, long / 2, -deep / 2, deep / 2, high, 'brick', RED)
    w = walls[0]
    for v in walls:
        v.slab('render', -0.35, v.length + 0.35, high, high + 0.28, 0.4, CAP, -0.3)
        for u in (0.0, v.length - 0.45):
            v.slab('render', u, u + 0.45, 0, high, 0.12, WHITE)
        v.slab('brick', 0.45, v.length - 0.45, 0, 0.35, 0.1, '#e2c8bc')
    for k in range(windows):
        u = 0.9 + (k + 0.5) * (w.length - 1.8) / windows
        w.slab('wood', u - 0.62, u + 0.62, 0.95, 2.6, 0.1, '#6b4a35')
        w.quad('lattice' if lattice else 'glass', u - 0.48, u + 0.48, 1.08, 2.47, 0.12, '#5a3a26')
        w.slab('render', u - 0.8, u + 0.8, 0.8, 0.92, 0.3, CAP)
    if keys:
        board(w, w.length / 2, high - 1.0, min(5.4, w.length - 1), 0.85, 0.16, '#f1ece0', keys, detail)


def dharahara(detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    s = Site(b, hard, ground, HUB, 0.0, detail)
    shapes, park = data['shapes'], [tuple(p) for p in data['grounds'][str(PARK)]]
    xs, zs = [p[0] for p in park], [p[1] for p in park]
    roads = world.near((min(xs), min(zs), max(xs) + 20, max(zs)), 20)
    s.segments = roads
    foot = middle(shapes[str(TOWER)])
    stand = middle(shapes[str(PLATFORM)])
    tower(b, hard, shapes[str(TOWER)], ground, detail)
    platform(b, hard, shapes[str(PLATFORM)], ground, detail)
    # Broad brick steps all round the platform, where people sit.
    y = ground(*stand)
    for r, h in ((18.6, 0.3), (17.0, 0.6), (15.4, 0.9)):
        lathe(b, 'brick', *stand, [(r, y - 0.6), (r, y + h)], (56, 28, 14)[detail], RED)
        lathe(b, 'paving', *stand, [(r, y + h), (r - 1.65, y + h)], (56, 28, 14)[detail], '#e2b8a4')
        if detail == 0:
            hard.tube('collision', (stand[0], y - 0.6, stand[1]), r, r, h + 0.6, 28)
    cone(b, hard, ground, detail)
    sundhara(b, hard, ground, detail)
    for a0, a1 in SPANS:
        pavilion(b, hard, ground, a0, a1, detail)
    fountain(b, hard, ground, lists, detail)
    # ---- the ground: grey slabs with bands of red brick, kept off the court, the lawns and the roads ----
    step = (1.6, 3.2, 6.4)[detail]
    court = [(p[0] + (p[0] - middle(COURT)[0]) * 0.0, p[1]) for p in COURT]
    for i in range(math.floor(min(xs) / step), math.ceil((max(xs) + 16) / step)):
        for j in range(math.floor(min(zs) / step), math.ceil(max(zs) / step)):
            q = [(i * step, (j + 1) * step), ((i + 1) * step, (j + 1) * step), ((i + 1) * step, j * step), (i * step, j * step)]
            m = ((i + 0.5) * step, (j + 0.5) * step)
            if not (inside(m, park) or inside(m, FORE)) or clearance(m, roads) < step * 0.71 + 0.2:
                continue
            if all(inside(p, court) for p in q) or any(all(inside(p, l) for p in q) for l in LAWNS):
                continue
            red = i % 5 == 0 or j % 5 == 0
            shade = 0.9 + 0.1 * chance(i, j)
            b.face('paving' if red else 'stone', [(x, ground(x, z) + 0.05, z) for x, z in q], '#e8ab96' if red else '#ffffff', uv=[(x / 2, -z / 2) if red else (x / 1.6, -z / 1.6) for x, z in q], shade=[shade] * 4)
    # ---- lawns: a brick kerb, clipped hedges, flowers, shrubs and trees ----
    for n, plot in enumerate(LAWNS):
        c = middle(plot)
        grass = [(p[0], ground(*p) + 0.16, p[1]) for p in plot]
        area = sum(a[0] * d[1] - d[0] * a[1] for a, d in zip(plot, plot[1:] + plot[:1]))
        cells = (6, 3, 1)[detail]
        for i in range(cells):
            for j in range(cells):
                at = lambda u, v: mix2(mix2(plot[0], plot[1], u), mix2(plot[3], plot[2], u), v)
                q = [at(i / cells, j / cells), at((i + 1) / cells, j / cells), at((i + 1) / cells, (j + 1) / cells), at(i / cells, (j + 1) / cells)]
                q = q if area < 0 else q[::-1]
                b.face('lawn', [(x, ground(x, z) + 0.16, z) for x, z in q], '#ffffff', shade=[0.9 + 0.1 * chance(i, j, n)] * 4)
        for a, d in zip(plot, plot[1:] + plot[:1]):
            l, k = math.dist(a, d), max(1, round(math.dist(a, d) / 3))
            yaw = math.atan2(-(d[1] - a[1]), d[0] - a[0])
            for i in range(k):
                m = mix2(a, d, (i + 0.5) / k)
                b.box('brick', (m[0], ground(*m) + 0.08, m[1]), (l / k + 0.02, 0.4, 0.26), RED, yaw, skip=('bottom',))
                if detail < 2:
                    b.box('render', (m[0], ground(*m) + 0.3, m[1]), (l / k + 0.02, 0.06, 0.34), CREAM, yaw)
            # Hedges inside the longer sides, open in the middle.
            p, q = [mix2(mix2(a, d, f), c, 0.12) for f in (0.08, 0.38)]
            campus.hedge(b, p, q, ground, detail, roads, 0.75, '#3a6a2c', flowers_=n % 2 == 0)
        if detail == 0:
            for k in range(5):
                x, z = [c[i] + (plot[k % 4][i] - c[i]) * (0.25 + 0.45 * chance(n, k, i)) for i in (0, 1)]
                if k == 0:
                    tree(s, lists, x, z, 0.95)
                elif k == 1:
                    norfolk(b, x, ground(x, z), z, 5.5 + 3 * chance(n, 3), detail, seed=n)
                    hard.box('collision', (x, ground(x, z) + 1.2, z), (0.35, 2.4, 0.35))
                elif k == 2:
                    tree(s, lists, x, z, 1.0, shrub=True)
                else:
                    flowers(b, x, ground(x, z) + 0.14, z, 1.1, ('#f0a21c', '#e58ab0', '#d8506a', '#f0eee6'), 26, n * 7 + k)
    # ---- the tall dark pines round Sundhara, as in the photos ----
    for k, (x, z) in enumerate(((-5165, -1178), (-5172.5, -1175.5), (-5201, -1190), (-5199, -1209), (-5160.5, -1204), (-5161, -1184), (-5190, -1218), (-5174, -1213.5))):
        norfolk(b, x, ground(x, z), z, 13 + 4 * chance(k, 5), detail, seed=k + 40)
        if detail == 0:
            hard.box('collision', (x, ground(x, z) + 1.2, z), (0.5, 2.4, 0.5))
    for k in range(6):
        x, z = -5096.5 + k * 1.35, -1168.0 - k * 9.0
        if clearance((x, z), roads) > 1.5:
            tree(s, lists, x, z, 1.05)
            b.box('brick', (x, ground(x, z) + 0.15, z), (1.7, 0.4, 1.7), RED)
    # ---- lamps and benches along the ways ----
    if detail < 2:
        for k, (x, z) in enumerate(((-5146, -1168.8), (-5133.8, -1169.4), (-5161, -1165), (-5133.6, -1193), (-5134.5, -1214.5), (-5162, -1172.5), (-5106, -1181), (-5105.5, -1200), (-5200.5, -1182), (-5225, -1196), (-5224, -1221), (-5249, -1200), (-5171, -1146.5), (-5150, -1138.5))):
            if clearance((x, z), roads) < 1.2 or any(inside((x, z), l) for l in LAWNS):
                continue
            y = ground(x, z)
            b.tube('metal', (x, y, z), 0.11, 0.06, 4.0, 8, '#23272b')
            b.box('metal', (x, y + 4.0, z), (0.9, 0.07, 0.07), '#23272b')
            for o in (-0.4, 0.4):
                b.blob('lamp', (x + o, y + 3.8, z), 0.17, '#fff3d0', seed=k, squash=0.9)
            if detail == 0:
                hard.box('collision', (x, y + 1.2, z), (0.25, 2.4, 0.25))
                p = (x + 1.6, z)
                if not any(inside(p, l) for l in LAWNS) and clearance(p, roads) > 1.5:
                    b.box('wood', (p[0], y + 0.46, p[1]), (1.7, 0.07, 0.45), '#8a5a34')
                    for o in (-0.65, 0.65):
                        b.box('stone', (p[0] + o, y + 0.22, p[1]), (0.16, 0.44, 0.42), GREY)
                    hard.box('collision', (p[0], y + 0.25, p[1]), (1.7, 0.5, 0.45))
    # ---- the gate on the Sundhara side, the ticket counter by it, the museum at the back ----
    at, e = edge_at(park, -1146.0)
    way_in(b, hard, ground, at, e, detail)
    counter = (-5123.5, -1132.2)
    hut(b, hard, ground, *counter, 0.2, 8.4, 4.0, 3.7, detail, [('ticketsNe', 0.36, '#7c2418'), ('tickets', 0.24, '#23201c')], 4)
    hut(b, hard, ground, -5196.0, -1229.0, 0.15, 30.0, 7.0, 4.0, detail, [('museum', 0.5, '#7c2418')], 9, False)
    flag(b, -5147.5, -1172.0, ground(-5147.5, -1172.0), 13, detail)
    # ---- the wall all round, with a second way in by the tower ----
    side = (-5192.0, -1144.5)
    stand_ = lambda p: at_a_stop(p)
    huts = [[(counter[0] - 4.6, counter[1] - 3), (counter[0] + 4.6, counter[1] - 1.2), (counter[0] + 4.0, counter[1] + 3.2), (counter[0] - 5.2, counter[1] + 1.4)]]
    runs = compound(s, park, roads, [(*at, 6.7), (*side, 4.2)], huts, detail, draw=False)
    railings(b, hard, ground, runs, detail)
    return b


def clears(data):
    """Ground where the generated town leaves no house: the whole park, and the forecourt."""
    return [[list(p) for p in data['grounds'][str(PARK)]], [list(p) for p in FORE]]


RECT = [-5268, -1246, -5084, -1122]
