# Ratna Park and the Kathmandu Fun Park at Bhrikutimandap.
#
# Measured: both outlines, Ratna Park's paths, gates and south wall, the fun park's pond, halls, booths and
# round rides from OpenStreetMap (places.json).
# From photos (CREDITS.md): Ratna Park's red wall and black fence, blue and white gate with a metal arch,
# green benches, low arched rails, clipped bushes; the fun park's white wheel with blue cabins, the
# carousel's dark red canopy, the Columbus ship on white lattice legs, tyre-edged pond, pale paving, twin lamps.
# ESTIMATED: which ride stands on which outline (the map does not name them), their sizes, planting.
# The parts that move are drawn by the game (src/world/valley/rides.ts) from the same rides.json.
import json, math, os
import campus
from campus import SIGNS, Block, board, compound, gateway, hedge, mouth, off_road, painted, panes
from common import DATA, Build, chance, clearance, inside
from facade import GLASS, Site, Wall, clipped, flag, flowers, lawn, norfolk, tree
from ground import PLACES, apron, area, turn, band, bench, fence, flat, grown, lamp, middle, mix, near_line, outline_of, palm, posts, rail, trees_in
from parks import lathe
from temples import beam

RIDES = json.load(open(os.path.join(DATA, '../../../src/world/valley/rides.json')))
RATNA, RATNA_GATE = 28523872, (-4908.6, -1820.6, 0.93, 0.37, 6.0)
WALL_RED = '#c4574a'
FLOWERS = (('#d8322c', '#e8445c'), ('#f0a21c', '#f3c23a'), ('#f0eee6', '#e58ab0'), ('#b8a4dc', '#8a76c0'))


def shelter(b, solid, x, y, z, detail, tone='#b8382c', r=2.6):
    """The park's umbrella: one post, eight panels, a ring of seats round it."""
    b.tube('metal', (x, y - 0.1, z), 0.13, 0.1, 3.3, (10, 6, 4)[detail], '#f0eee6')
    for k in range(8):
        a, c = k * math.tau / 8, (k + 1) * math.tau / 8
        p, q = (x + r * math.cos(a), y + 2.65, z + r * math.sin(a)), (x + r * math.cos(c), y + 2.65, z + r * math.sin(c))
        t = (x, y + 3.5, z)
        b.face('paint', [q, p, t], tone if k % 2 else '#f3efe2')
        b.face('paint', [p, q, (x, y + 3.42, z)], '#d9d2c0')
        if detail == 0:
            f = [q, p, (p[0], y + 2.42, p[2]), (q[0], y + 2.42, q[2])]
            b.face('paint', f[::-1], tone)
            b.face('paint', f, tone)
            beam(b, 'metal', (x, y + 2.2, z), mix(p, (x, y + 2.7, z), 0.25), 0.05, '#f0eee6')
    if detail < 2:
        lathe(b, 'render', x, z, [(1.15, y - 0.1), (1.15, y + 0.44), (0.62, y + 0.44), (0.62, y - 0.1)], 16, '#d8cdb8')
    if detail == 0:
        solid.tube('collision', (x, y - 0.1, z), 1.15, 1.15, 0.55, 10)
        solid.box('collision', (x, y + 1.4, z), (0.3, 2.8, 0.3))


def arches(b, line, ground, segments, detail, tone='#c8362c', keep=0.5):
    """Low hoops of painted rail along a lawn's edge."""
    if detail == 2:
        return
    for p, (ex, ez) in posts(line, 1.0 if detail == 0 else 3.0):
        if clearance(p, segments) < keep:
            continue
        y, w = ground(*p) - 0.05, 0.46 if detail == 0 else 1.4
        n = 6 if detail == 0 else 3
        pts = [(p[0] - ex * w * math.cos(k * math.pi / n), y + (0.12 + 0.46 * math.sin(k * math.pi / n) if 0 < k < n else 0), p[1] - ez * w * math.cos(k * math.pi / n)) for k in range(n + 1)]
        for a, c in zip(pts, pts[1:]):
            beam(b, 'paint', a, c, 0.05, tone if int(p[0] + p[1]) % 2 else '#f2efe6')


def ratnapark(detail, ground, solid, data, world, lists):
    b = Build()
    ring = outline_of('ratnapark', RATNA)
    segments = world.near((-5010, -1880, -4800, -1665), 20)
    s = Site(b, solid, ground, middle(ring), 0.0, detail)
    s.segments = segments
    own = [(a, c, h) for a, c, h in segments if inside(mix(a, c, 0.5), ring) and h < 3]
    lawn(b, ring, ground, segments, clearance, detail, 3.0, 0.35)
    # ---- hoops along every path, benches facing them, lamps between ----
    for i, (a, c, h) in enumerate(own):
        l = math.dist(a, c)
        if l < 3:
            continue
        e = ((c[0] - a[0]) / l, (c[1] - a[1]) / l)
        for sg in (-1, 1):
            n = (-e[1] * sg, e[0] * sg)
            off = lambda t, d: (a[0] + e[0] * t + n[0] * d, a[1] + e[1] * t + n[1] * d)
            arches(b, [off(0.5, h + 0.75), off(l - 0.5, h + 0.75)], ground, segments, detail)
            for k in range(int(l / 11) + 1):
                t = 4 + k * 11 + 3 * (sg > 0)
                p = off(t, h + 1.9)
                if t < l - 1.5 and clearance(p, segments) > 1.1 and inside(p, ring) and near_line(p, ring) > 1.5:
                    if (k + i) % 3 == 2:
                        lamp(b, solid, p[0], ground(*p), p[1], detail, 3.8, '#1f5c46', 2, math.atan2(-e[1], e[0]))
                    else:
                        bench(b, solid, p[0], ground(*p), p[1], math.atan2(-n[0], -n[1]), detail, '#2f8a5a')
                        if detail == 0 and k % 2:
                            q = off(t + 1.6, h + 1.9)
                            b.tube('paint', (q[0], ground(*q), q[1]), 0.22, 0.26, 0.75, 8, '#2f6fae')
    # ---- the round beds in the two loops, a small pool, umbrellas, clipped bushes ----
    for i, (x, z, r) in enumerate(((-4932.5, -1819, 4.6), (-4893, -1802.5, 4.4), (-4948, -1772, 3.4), (-4871, -1752, 3.6))):
        if clearance((x, z), segments) < r + 0.8:
            r = clearance((x, z), segments) - 0.8
        if r < 1.5:
            continue
        circle = [(x + r * math.cos(k * math.tau / 28), z + r * math.sin(k * math.tau / 28)) for k in range(28)]
        y = max(ground(*p) for p in circle)
        if i == 2:
            from royal import basin, lilies
            basin(b, solid, circle, y, detail, 0.45, '#d9d2c4')
            lilies(b, circle, y + 0.3, 30, detail, 7)
            lathe(b, 'render', x, z, [(0.6, y), (0.35, y + 0.8), (1.1, y + 1.1), (1.1, y + 1.2), (0.2, y + 1.15), (0.2, y + 1.6), (0.6, y + 1.8), (0.6, y + 1.88), (0.05, y + 1.85)], (14, 8, 5)[detail], '#e8e2d4')
            continue
        band(b, 'brick', circle, -0.12, 0.12, lambda u, v: y + 0.16, '#ffffff', True)
        if detail < 2:
            for a, c in zip(circle, circle[1:] + circle[:1]):
                m = mix(a, c, 0.5)
                b.box('brick', (m[0], y - 0.05, m[1]), (math.dist(a, c), 0.4, 0.22), '#ffffff', math.atan2(-(c[1] - a[1]), c[0] - a[0]), skip=('bottom',))
        if detail == 0:
            n = int(r * r * 2.4)
            for q in range(n):
                a, d = q * 2.39996, (r - 0.4) * math.sqrt((q + 0.5) / n)
                p = (x + d * math.cos(a), z + d * math.sin(a))
                flowers(b, p[0], ground(*p) + 0.05, p[1], 0.42, FLOWERS[int(d / r * 3.99)], 11, q + i * 300)
        clipped(b, x, y + 1.0, z, 1.0, detail, seed=i)
    for i, p in enumerate(((-4969, -1800), (-4964, -1768), (-4925, -1752), (-4880, -1775), (-4856, -1768), (-4852, -1722), (-4936, -1790))):
        if clearance(p, segments) > 3.4:
            shelter(b, solid, p[0], ground(*p), p[1], detail, ('#b8382c', '#2a7a4c', '#2a62b0')[i % 3])
    spots = []
    for k in range(260):
        p = (-4992 + 172 * chance(k, 61), -1850 + 160 * chance(k, 62))
        if len(spots) < 34 and inside(p, ring) and near_line(p, ring) > 2 and 1.6 < clearance(p, segments) < 3.4 and all(math.dist(p, q) > 7 for q in spots):
            spots.append(p)
            clipped(b, p[0], ground(*p) + 0.7, p[1], 0.62 + 0.3 * chance(k), detail, ('#36552b', '#3f6330')[k % 2], seed=k)
    # The small shrine under a tree: cream and red rings on its dome.
    x, z = -4984.6, -1829.0
    if clearance((x, z), segments) < 2:
        x, z = -4978, -1826
    y = ground(x, z)
    b.box('render', (x, y + 0.2, z), (3.4, 0.8, 3.4), '#c9a894', skip=('bottom',))
    b.box('render', (x, y + 1.6, z), (2.3, 2.2, 2.3), '#ecdcb8')
    lathe(b, 'render', x, z, [(1.45, y + 2.7), (1.45, y + 2.95), (1.15, y + 3.0), (1.2, y + 3.4), (1.0, y + 3.9), (0.55, y + 4.3), (0.15, y + 4.5)], (18, 10, 6)[detail], '#ecdcb8')
    for r, h in ((1.24, 3.15), (1.2, 3.5), (0.95, 3.95), (0.6, 4.25)):
        lathe(b, 'paint', x, z, [(r, y + h), (r + 0.03, y + h + 0.06), (r, y + h + 0.12)], (18, 10, 6)[detail], '#b3202a')
    lathe(b, 'gilt', x, z, [(0.16, y + 4.45), (0.2, y + 4.7), (0.03, y + 5.3)], 8, '#d2a02e')
    for k in range(4):
        a = k * math.pi / 2
        c, sn = math.cos(a), math.sin(a)
        w = Wall(b, (x - c * 1.16 + sn * 1.16, z + sn * 1.16 + c * 1.16), (x + c * 1.16 + sn * 1.16, z - sn * 1.16 + c * 1.16), y + 0.6)
        w.arch('paint', w.length / 2, 0.0, 1.0, 1.1, 0.02, '#5a1d16')
    if detail == 0:
        solid.box('collision', (x, y + 1.5, z), (3.4, 3.4, 3.4))
        flowers(b, x + 1.4, y + 0.62, z + 1.4, 0.4, ('#e8762a', '#f0a21c'), 16, 9)
    # ---- the red wall with its black fence, the blue and white gate ----
    gx, gz, ex, ez, wide = RATNA_GATE
    gates = [(gx, gz, wide / 2 + 1.6), (-4993.2, -1746.5, 2.6)]
    runs = compound(s, ring, segments, gates, [], detail, 1.0, 'render', WALL_RED, '#f0e6d4')
    for p, q in runs:
        h = max(ground(*p), ground(*q)) + 1.1
        rail(b, solid, [p, q], lambda x, z, h=h: h, detail, 1.15, '#23282b', 0.2, hard=False, step=3)
    n = (-ez, ex)
    at = lambda u, h, v=0.0: (gx + ex * u + n[0] * v, ground(gx, gz) + h, gz + ez * u + n[1] * v)
    yaw = math.atan2(-ez, ex)
    for sg in (-1, 1):
        for k, u in enumerate((wide / 2 + 0.4, wide / 2 + 2.2)):
            b.box('render', at(sg * u, 1.3 - k * 0.3), (0.7, 3.2 - k * 0.6, 0.7), '#2f6fae' if k == 0 else '#f0eee6', yaw, skip=('bottom',))
            b.box('render', at(sg * u, 2.98 - k * 0.6), (0.9, 0.16, 0.9), '#f0eee6', yaw)
        b.box('render', at(sg * (wide / 2 + 1.3), 0.5), (1.4, 1.5, 0.3), '#2f6fae', yaw, skip=('bottom',))
        if detail == 0:
            solid.box('collision', at(sg * (wide / 2 + 1.3), 1.0), (2.6, 3.0, 0.7), yaw=yaw)
    m = (16, 8, 5)[detail]
    for v in (-0.22, 0.22):
        for r in (0.0, 0.85):
            pts = [at(-(wide / 2 + 0.4) * math.cos(k * math.pi / m), 3.0 + r + 1.5 * math.sin(k * math.pi / m), v) for k in range(m + 1)]
            for a, c in zip(pts, pts[1:]):
                beam(b, 'metal', a, c, 0.08, '#e9ecee')
    if detail < 2:
        for back in (0, 1):
            a, c = at(-2.7, 0, 0.3)[::2], at(2.7, 0, 0.3)[::2]
            w = Wall(b, a, c, at(0, 0)[1]) if not back else Wall(b, at(2.7, 0, -0.3)[::2], at(-2.7, 0, -0.3)[::2], at(0, 0)[1])
            board(w, w.length / 2, 3.65, 4.6, 1.35, 0.05, '#2f6fae', [('ratna', 0.72, '#ffffff'), ('ratnaEn', 0.42, '#f3d34a')], detail)
    # The kiosks at the bus stop, and the park's little store.
    for ident, tone in ((906596616, '#2f6fae'), (915581574, '#e8dcc0')):
        # The kiosks are cut short of the plot where the game has a house of its own.
        p = [(-4999.4, -1757.5), (-4994.85, -1759.8), (-4991.41, -1752.88), (-4996.01, -1750.62)] if ident == 906596616 else outline_of('ratnapark', ident)
        o = Block(s, off_road(p, segments), 1, 3.0, 'render', '#ece6d8')
        for w in o.walls:
            w.slab('metal', -0.4, w.length + 0.4, 3.0, 3.14, 0.7, tone, -0.2)
            if w.length > 6:
                for k in range(int(w.length / 2.6)):
                    w.quad('paint', 0.4 + k * 2.6, 2.7 + k * 2.6, 0.1, 2.4, 0.04, ('#4a6f8f', '#a8463a', '#8f9599')[k % 3])
    old = lambda p: clearance(p, segments) < 3.2 or any(math.dist(p, q) < 4 for q in spots) or near_line(p, ring) < 2.6 or any(math.dist(p, q) < 7 for q in ((-4932.5, -1819), (-4893, -1802.5), (-4948, -1772), (-4871, -1752), (x, z)))
    trees_in(s, lists, ring, segments, 46, 63, old, (1.3, 2.0), 7.5, 3.2)
    return b


# ---------------------------------------------------------------- the Kathmandu Fun Park
FUN, FUN_GATE = 186148765, (-4466.0, -1307.6, 0.99, 0.155, 6.4)
STRIPE = ('#d8322c', '#f3c62a')


def striped(b, solid, line, ground, detail, tones=STRIPE, high=0.95, step=1.8):
    """The queue rails: yellow and red by turns."""
    if detail == 2:
        return
    for i, (p, (ex, ez)) in enumerate(posts(line, step)):
        q = (p[0] + ex * step, p[1] + ez * step)
        if i * step + step > sum(math.dist(a, c) for a, c in zip(line, line[1:])) + 0.3:
            break
        rail(b, solid, [p, q], ground, detail, high, tones[i % 2], 0.3 if detail == 0 else 0, 'paint', step)


def booth(b, solid, x, z, y, yaw, detail, tone, key, wide=2.4):
    """A ticket or snack booth with a striped awning."""
    c, sn = math.cos(yaw), math.sin(yaw)
    at = lambda u, v: (x + c * u + sn * v, z - sn * u + c * v)
    q = [at(-wide / 2, 0.9), at(wide / 2, 0.9), at(wide / 2, -0.9), at(-wide / 2, -0.9)]
    for i, (a, d) in enumerate(zip(q, q[1:] + q[:1])):
        w = Wall(b, a, d, y)
        w.quad('paint', 0, w.length, -0.3, 2.5, 0, tone)
        if i == 0:
            w.quad('paint', 0.25, w.length - 0.25, 1.0, 1.95, 0.02, '#2b2420')
            w.slab('wood', 0.1, w.length - 0.1, 0.92, 1.0, 0.35, '#8a5a3c')
            n = 8 if detail == 0 else 4
            for k in range(n):
                u0, u1 = -0.2 + (w.length + 0.4) * k / n, -0.2 + (w.length + 0.4) * (k + 1) / n
                f = [w.at(u0, 2.1, 1.0), w.at(u1, 2.1, 1.0), w.at(u1, 2.5, 0.02), w.at(u0, 2.5, 0.02)]
                b.face('cloth', f, '#f3efe2' if k % 2 else '#d8322c')
                b.face('cloth', f[::-1], '#d9d2c0')
            if detail < 2:
                board(w, w.length / 2, 2.55, w.length + 0.1, 0.55, 0.06, '#1d4fa0', [(key, 0.34, '#ffffff')], detail)
    b.box('metal', (x, y + 2.54, z), (wide + 0.3, 0.08, 2.1), '#c9ccd0', yaw)
    if detail == 0:
        solid.box('collision', (x, y + 1.2, z), (wide, 2.6, 1.8), yaw=yaw)


def funpark(detail, ground, solid, data, world, lists):
    b = Build()
    ring = outline_of('funpark', FUN)
    segments = world.near((-4570, -1335, -4395, -1070), 20)
    s = Site(b, solid, ground, middle(ring), 0.0, detail)
    s.segments = segments
    R = RIDES
    pond = outline_of('funpark', 112798694)
    gx, gz, ex, ez, wide = FUN_GATE
    walks = [[(gx, gz), (-4467, -1296), (-4464, -1284), (-4461, -1276), (-4448, -1262), (-4447, -1240), (-4452, -1215), (-4456, -1198), (-4470, -1180), (-4500, -1177), (-4505, -1186), (-4512, -1205), (-4513, -1232), (-4511, -1262), (-4500, -1294), (-4484, -1298), (-4467, -1296)],
             [(-4513, -1232), (-4494, -1220), (-4478, -1217), (-4452, -1215)], [(-4511, -1262), (-4492, -1262), (-4478, -1257), (-4448, -1252)], [(-4500, -1177), (-4524, -1186), (-4527, -1200)],
             [(-4505, -1186), (-4506, -1150), (-4500, -1140), (-4480, -1137), (-4457, -1144), (-4447, -1160), (-4456, -1180)]]
    near = lambda p: min(near_line(p, w, False) for w in walks)
    discs = [(R[k]['x'], R[k]['z'], r) for k, r in (('wheel', 8), ('carousel', 6.4), ('swings', 7.4), ('ship', 6))]
    discs += [(R['coaster']['x'], R['coaster']['z'], 0)]
    # ---- pale paving on the walks and round the rides, grass between ----
    cell = (1.8, 3.6, 7.2)[detail]
    halls = [(i, outline_of('funpark', i)) for i in (341385695, 341385277, 906024014, 906024020, 906024025, 906024026, 906024035, 649139212, 341858632, 206077300, 206077302, 206077310, 906006908, 906024033, 341858630)]
    for i in range(math.floor(-4557 / cell), math.ceil(-4410 / cell)):
        for j in range(math.floor(-1320 / cell), math.ceil(-1083 / cell)):
            q = [(i * cell, j * cell), ((i + 1) * cell, j * cell), ((i + 1) * cell, (j + 1) * cell), (i * cell, (j + 1) * cell)]
            m = middle(q)
            if not all(inside(p, ring) and clearance(p, segments) > 0.6 for p in q) or inside(m, pond) or any(inside(p, pond) for p in q):
                continue
            flat(b, 'lawn', q, lambda x, z: ground(x, z) + 0.05, '#ffffff')
    # Block paving with a pale kerb, laid over the grass: walks, then round the rides, then round the halls.
    def pave(line, half, up, closed=False):
        pts = []
        for a, c in zip(line, line[1:] + (line[:1] if closed else [])):
            n = max(1, math.ceil(math.dist(a, c) / (1.6, 3, 6)[detail]))
            pts += [mix(a, c, k / n) for k in range(n)]
        pts += [] if closed else [line[-1]]
        # The bends are eased.
        for _ in range(3):
            pts = [p if not closed and i in (0, len(pts) - 1) else tuple((pts[i - 1][k] + 2 * p[k] + pts[(i + 1) % len(pts)][k]) / 4 for k in (0, 1)) for i, p in enumerate(pts)]
        y = lambda x, z: ground(x, z) + up
        n = (4, 2, 1)[detail]
        for k in range(n):
            band(b, 'concrete', pts, -half + 2 * half * k / n, -half + 2 * half * (k + 1) / n, y, '#e4dfd3', closed)
        if detail < 2:
            for sg in (-1, 1):
                band(b, 'concrete', pts, *sorted((sg * half, sg * (half + 0.2))), lambda x, z: y(x, z) + 0.03, '#b9b3a6', closed)
    for w in walks:
        loop = math.dist(w[1], w[-1]) < 0.1 and len(w) > 6
        if loop:
            pave(w[:2], 2.6, 0.1)
            pave(w[1:-1], 2.4, 0.1, True)
        else:
            pave(w, 2.4, 0.1)
    for x, z, r in discs:
        n = (36, 20, 12)[detail]
        for r0, r1 in zip((0.05, r / 3, r * 2 / 3), (r / 3, r * 2 / 3, r)) if r else ():
            circle = lambda q: [(x + q * math.cos(a * math.tau / n), z + q * math.sin(a * math.tau / n)) for a in range(n)]
            i0, i1 = circle(r0), circle(r1)
            for a in range(n):
                flat(b, 'concrete', [i0[a], i1[a], i1[(a + 1) % n], i0[(a + 1) % n]], lambda u, v: ground(u, v) + 0.155, '#d6cfc0')
        if r and detail < 2:
            band(b, 'concrete', circle(r), 0, 0.2, lambda u, v: ground(u, v) + 0.13, '#efe9dc', True)
    for _, h in halls:
        if all(inside(p, ring) for p in h):
            sg = 1 if turn(h) > 0 else -1
            for k in (0, 1):
                band(b, 'concrete', h, *sorted((-sg * k * 0.8, -sg * (k + 1) * 0.8)), lambda x, z: ground(x, z) + 0.2, '#d8d2c6', True)
    # ---- the giant wheel's legs and platform ----
    w = R['wheel']
    y = ground(w['x'], w['z'])
    c, sn = math.cos(w['yaw']), math.sin(w['yaw'])
    at = lambda o, u, h, v: (o['x'] + math.cos(o['yaw']) * u + math.sin(o['yaw']) * v, ground(o['x'], o['z']) + h, o['z'] - math.sin(o['yaw']) * u + math.cos(o['yaw']) * v)
    for v in (-1.75, 1.75):
        for u in (-4.6, 4.6):
            beam(b, 'metal', at(w, u, -0.2, v * 1.7), at(w, 0, w['axle'], v), 0.34, '#f0f1ee')
        for f in (0.3, 0.6):
            beam(b, 'metal', at(w, -4.6 * (1 - f), w['axle'] * f, v * (1.7 - 0.7 * f)), at(w, 4.6 * (1 - f), w['axle'] * f, v * (1.7 - 0.7 * f)), 0.16, '#f0f1ee')
            if detail < 2:
                beam(b, 'metal', at(w, -4.6 * (1 - f), w['axle'] * f, v * (1.7 - 0.7 * f)), at(w, 4.6 * (0.7 - f if f < 0.5 else 0), w['axle'] * (f + 0.3), v * (1.49 - 0.7 * f)), 0.1, '#2a62b0')
        if detail == 0:
            for u in (-4.6, 4.6):
                p = at(w, u * 0.9, 1.2, v * 1.65)
                solid.box('collision', p, (0.8, 3, 0.8), yaw=w['yaw'])
    p = at(w, 0, 0.35, 0)
    b.box('metal', p, (4.6, 0.7, 2.4), '#8f959a', w['yaw'], skip=('bottom',))
    if detail == 0:
        solid.box('collision', p, (4.6, 0.7, 2.4), yaw=w['yaw'])
    for sg in (-1, 1):
        striped(b, solid, [at(w, -6.4, 0, sg * 4.6)[::2], at(w, 6.4, 0, sg * 4.6)[::2]], ground, detail)
    name(b, at(w, 0, 0, 5.4), w['yaw'], y, 'wheel', detail)
    # ---- the carousel's ring, the swings' ring ----
    for key, sign, tones in (('carousel', 'carousel', ('#ffffff', '#f3e6d6')), ('swings', None, STRIPE)):
        o = R[key]
        y = ground(o['x'], o['z'])
        r = o['r'] + (0.35 if key == 'carousel' else -2.9)
        lathe(b, 'render', o['x'], o['z'], [(r, y - 0.3), (r, y + 0.32), (0.05, y + 0.34)], (32, 18, 10)[detail], '#d8c8b8')
        r = o['r'] + (1.7 if key == 'carousel' else 2.6)
        loop = [(o['x'] + r * math.cos(a * math.tau / 40), o['z'] + r * math.sin(a * math.tau / 40)) for a in range(3, 41)]
        striped(b, solid, loop, ground, detail, tones, 0.95, 1.5)
        if detail == 0:
            solid.tube('collision', (o['x'], y - 0.3, o['z']), r - (1.4 if key == 'carousel' else 5.0), r - (1.4 if key == 'carousel' else 5.0), 3.4, 12)
        if sign:
            name(b, (o['x'], 0, o['z'] - r - 0.4), math.pi, y, sign, detail)
    # ---- Columbus on its lattice legs ----
    o = R['ship']
    for v in (-2.1, 2.1):
        for u in (-3.6, 3.6):
            legs = [(u - 0.28, v), (u + 0.28, v)]
            for d in (-0.28, 0.28):
                beam(b, 'metal', at(o, u + d, -0.2, v * 1.25), at(o, d, o['axle'] + 0.1, v), 0.12, '#f4f4f0')
            if detail < 2:
                n = 9 if detail == 0 else 4
                for k in range(n):
                    f, g = k / n, (k + 1) / n
                    P = lambda d, t: at(o, (u + d) * (1 - t) + d * t, o['axle'] * t, v * (1.25 - 0.25 * t))
                    beam(b, 'metal', P(-0.28, f), P(0.28, g), 0.06, '#f4f4f0')
                    beam(b, 'metal', P(0.28, f), P(-0.28, g), 0.06, '#f4f4f0')
            if detail == 0:
                solid.box('collision', at(o, u * 0.92, 1.2, v * 1.2), (0.9, 3, 0.4), yaw=o['yaw'])
    beam(b, 'metal', at(o, 0, o['axle'], -2.4), at(o, 0, o['axle'], 2.4), 0.3, '#d8322c')
    for sg in (-1, 1):
        rail(b, solid, [at(o, -5.6, 0, sg * 3.5)[::2], at(o, 5.6, 0, sg * 3.5)[::2]], ground, detail, 1.0, '#f4f4f0', 0.3, 'paint')
    name(b, at(o, 0, 0, 4.2), o['yaw'], ground(o['x'], o['z']), 'columbus', detail)
    # ---- the train's rails, with a little station; the dragon coaster on trestles ----
    o = R['train']
    loop = [(o['x'] + o['a'] * math.cos(k * math.tau / 64), o['z'] + o['b'] * math.sin(k * math.tau / 64)) for k in range(64)]
    band(b, 'stone', loop, -0.75, 0.75, lambda x, z: ground(x, z) + 0.11, '#a39c90', True)
    for d in (-0.3, 0.3):
        band(b, 'metal', loop, d - 0.05, d + 0.05, lambda x, z: ground(x, z) + 0.2, '#7d8286', True)
    if detail == 0:
        for p, (ax, az) in posts(loop + loop[:1], 0.7):
            b.box('wood', (p[0], ground(*p) + 0.13, p[1]), (0.18, 0.08, 1.0), '#5a4434', math.atan2(-az, ax), skip=('bottom',))
        lawnring = [(o['x'] + (o['a'] - 1.5) * math.cos(k * math.tau / 40), o['z'] + (o['b'] - 1.5) * math.sin(k * math.tau / 40)) for k in range(41)]
        for k in range(24):
            a = k * 2.4
            p = (o['x'] + 0.45 * k ** 0.5 * math.cos(a), o['z'] + 0.45 * k ** 0.5 * math.sin(a))
            flowers(b, p[0], ground(*p) + 0.06, p[1], 0.4, FLOWERS[k % 3], 10, k + 900)
    p = (o['x'], o['z'] - o['b'] - 2.3)
    y = ground(*p)
    b.box('render', (p[0], y + 0.1, p[1]), (6, 0.4, 2.0), '#d8c8b8', skip=('bottom',))
    for u in (-2.6, 2.6):
        b.box('paint', (p[0] + u, y + 1.4, p[1] - 0.5), (0.14, 2.6, 0.14), '#d8322c')
        if detail == 0:
            solid.box('collision', (p[0] + u, y + 1.4, p[1] - 0.5), (0.2, 2.6, 0.2))
    for sg in (-1, 1):
        f = [(p[0] - 3.2 * sg, y + 2.6, p[1] - 0.5 + sg * 1.4), (p[0] + 3.2 * sg, y + 2.6, p[1] - 0.5 + sg * 1.4), (p[0] + 3.2 * sg, y + 3.3, p[1] - 0.5), (p[0] - 3.2 * sg, y + 3.3, p[1] - 0.5)]
        b.face('metal', f, '#2a7a4c')
        b.face('metal', f[::-1], '#d9d5c8')
    name(b, (p[0], 0, p[1] - 1.2), math.pi, y, 'train', detail)
    o = R['coaster']
    path = [coaster(o, k / 72, ground) for k in range(72)]
    for i, p in enumerate(path):
        q = path[(i + 1) % 72]
        l = math.dist(p[::2], q[::2]) or 1
        n = (-(q[2] - p[2]) / l * 0.42, (q[0] - p[0]) / l * 0.42)
        for sg in (-1, 1):
            beam(b, 'metal', (p[0] + n[0] * sg, p[1], p[2] + n[1] * sg), (q[0] + n[0] * sg, q[1], q[2] + n[1] * sg), 0.1, '#d8322c')
        if detail == 0:
            beam(b, 'metal', (p[0] - n[0], p[1] - 0.04, p[2] - n[1]), (p[0] + n[0], p[1] - 0.04, p[2] + n[1]), 0.07, '#f3c62a')
        if i % (4 if detail == 0 else 6) == 0:
            g = ground(p[0], p[2])
            for sg in (-1, 1):
                beam(b, 'metal', (p[0] + n[0] * sg * 2.0, g - 0.1, p[2] + n[1] * sg * 2.0), (p[0] + n[0] * sg, p[1], p[2] + n[1] * sg), 0.11, '#2a62b0')
            if detail == 0:
                solid.box('collision', (p[0], (g + p[1]) / 2, p[2]), (1.1, p[1] - g + 0.4, 1.1))
    loop = [(o['x'] + (o['a'] + 1.8) * math.cos(k * math.tau / 44), o['z'] + (o['b'] + 1.8) * math.sin(k * math.tau / 44)) for k in range(4, 45)]
    striped(b, solid, loop, ground, detail)
    name(b, (o['x'] + 2.4, 0, o['z'] - o['b'] - 2.6), math.pi, ground(o['x'], o['z'] - o['b'] - 2), 'coaster', detail)
    # ---- the dodgem hall: a deck under a striped roof on posts ----
    r = outline_of('funpark', 341385695)
    y = max(ground(*p) for p in r) + 0.25
    flat(b, 'metal', r, y, '#6f767b')
    c0 = middle(r)
    for a, d in zip(r, r[1:] + r[:1]):
        l = math.dist(a, d)
        w = Wall(b, a, d, y) if (Wall(b, a, d, y).n[0] * (a[0] - c0[0]) + Wall(b, a, d, y).n[1] * (a[1] - c0[1])) > 0 else Wall(b, d, a, y)
        w.quad('render', 0, l, -0.9, 0, 0, '#c9c2b4')
        w.slab('paint', 0, l, 0, 0.45, 0.06, '#1d4fa0', -0.3)
        w.quad('paint', l, 0, 0, 0.45, -0.3, '#d8322c')
        w.slab('paint', -0.6, l + 0.6, 3.5, 4.35, 0.6, '#d8322c', 0.45)
        if detail < 2:
            for k in range(int(l / 0.9)):
                x, h, z = w.at(0.4 + k * 0.9, 3.92, 0.66)
                b.blob('lamp', (x, h, z), 0.1, '#ffe9a8', squash=1.0)
            board(w, l / 2, 3.55, 7.0, 0.75, 0.66, '#1d4fa0', [('cars', 0.52, '#f3d34a')], detail)
        n = 4
        for k in range(n):
            x, h, z = w.at(l * k / n + 0.2, 0, -0.1)
            b.box('paint', (x, y + 1.75, z), (0.2, 3.5, 0.2), '#f4f4f0', w.yaw)
            if detail == 0:
                solid.box('collision', (x, y + 1.75, z), (0.3, 3.5, 0.3), yaw=w.yaw)
        if detail == 0:
            Wall(solid, w.a, w.at(l, 0)[::2], y).quad('collision', 0, l, -0.9, 0.5, 0.0, '#ffffff')
            Wall(solid, w.at(l, 0)[::2], w.a, y).quad('collision', 0, l, -0.9, 0.5, 0.0, '#ffffff')
        g = grown(r, 0.6)
        i = r.index(a)
        p, q = g[i], g[(i + 1) % len(r)]
        t = (c0[0], y + 6.2, c0[1])
        for k in range(6):
            u, v = mix(p, q, k / 6), mix(p, q, (k + 1) / 6)
            f = [(u[0], y + 4.35, u[1]), (v[0], y + 4.35, v[1]), t]
            up = (f[1][2] - f[0][2]) * (t[0] - f[0][0]) - (f[1][0] - f[0][0]) * (t[2] - f[0][2])
            b.face('cloth', f if up > 0 else f[::-1], '#d8322c' if k % 2 else '#f3efe2')
            b.face('cloth', f[::-1] if up > 0 else f, '#c9bfae')
    # ---- the House of Horror, the pavilions, booths ----
    o = Block(s, off_road(outline_of('funpark', 341858632), segments, 1.0), 1, 5.6, 'render', '#4a4450')
    f = o.facing(-4470, -1262, 8)
    m = f.length / 2
    f.slab('render', m - 3, m + 3, 0, 7.4, 0.5, '#3a3440', -0.4)
    f.gable('render', m - 3, m + 3, 7.4, 2.2, 0.5, '#3a3440', '#7a2a5a', -0.2)
    f.arch('paint', m, 0, 2.6, 2.2, 0.54, '#140d12')
    if detail < 2:
        for sg in (-1, 1):
            # Eyes over the mouth of the door, and teeth in it.
            b.face('lamp', [f.at(m + sg * 1.2 + 0.55 * math.cos(k * math.tau / 10), 5.1 + 0.34 * math.sin(k * math.tau / 10) + sg * 0.0, 0.58) for k in range(10)], '#ffd23a')
            b.face('paint', [f.at(m + sg * 1.2 + 0.16 * math.cos(k * math.tau / 8), 5.1 + 0.3 * math.sin(k * math.tau / 8), 0.62) for k in range(8)], '#140d12')
            f.slab('render', m + sg * 5.2 - 0.9, m + sg * 5.2 + 0.9, 0, 7.0, 0.4, '#5a5262', -1.2)
            f.gable('tiles', m + sg * 5.2 - 1.2, m + sg * 5.2 + 1.2, 7.0, 2.4, 0.4, '#5a2a4a', '#2a1a2a', -1.2)
        for k in range(8):
            u = m - 1.2 + k * 0.32
            b.face('paint', [f.at(u, 3.35, 0.6), f.at(u + 0.3, 3.35, 0.6), f.at(u + 0.15, 2.75, 0.6)][::-1], '#f0eee6')
        board(f, m, 5.75, 5.6, 0.95, 0.6, '#7a1a1f', [('horror', 0.62, '#f3d34a')], detail)
    for w in o.walls:
        w.slab('render', -0.2, w.length + 0.2, 5.4, 5.7, 0.25, '#7a2a5a')
        if w is not f and w.length > 5:
            for k in range(3):
                w.arch('paint', w.length * (k + 0.5) / 3, 1.4, 1.2, 1.4, 0.05, '#1b1420')
    for ident, hall in halls:
        if ident in (341385695, 341858632):
            continue
        q = Block(s, off_road(hall, segments, 0.8), 1, 3.4 if area(hall) < 60 else 4.2, 'render', ('#e8d8b8', '#cfe0e4', '#ecc8b8', '#d8e4c4')[ident % 4])
        tone = ('#2a7a4c', '#d8322c', '#1d4fa0', '#e8962a')[ident % 4]
        for w in q.walls:
            w.slab('metal', -0.7, w.length + 0.7, q.high, q.high + 0.14, 0.9, tone, -0.4)
            n = max(1, round(w.length / 3.0))
            for k in range(n):
                if w.length > 2.6:
                    if (k + ident) % 3 == 0:
                        w.quad('paint', w.length * (k + 0.5) / n - 1.0, w.length * (k + 0.5) / n + 1.0, 0.02, 2.4, 0.04, '#8f959a')
                    else:
                        panes(w, w.length * (k + 0.5) / n, 0.95, 1.8, 1.4, detail, 2)
        w = max(q.walls, key=lambda v: v.length)
        if ident in (906024035, 649139212, 341385277, 206077300):
            board(w, w.length / 2, q.high - 0.95, min(8, w.length - 0.6), 0.75, 0.12, tone, [('snacks', 0.42, '#ffffff')], detail)
        q.roof(ident % 97, 1, 0, cabin=False)
    for x, z, yaw, tone, key in ((-4477.5, -1303.5, math.pi, '#e8dcc0', 'ticketsEn'), (-4466.0, -1255.6, 0.0, '#e8dcc0', 'ticketsEn'), (-4493.5, -1189.5, 0.4, '#cfe0e4', 'snacks'), (-4465.8, -1216.5, 0.2, '#ecc8b8', 'snacks'), (-4500.8, -1229.4, -1.2, '#e8dcc0', 'ticketsEn')):
        booth(b, solid, x, z, ground(x, z), yaw, detail, tone, key, 2.6)
    # ---- the pond: a tyre-lined kerb, white rails, a landing for the boats ----
    lip = pond + pond[:1]
    y = max(ground(p[0] + d, p[1] + e) for p in pond for d in (-1.5, 1.5) for e in (-1.5, 1.5))
    for p, (ax, az) in posts(lip, 0.72 if detail == 0 else 2.0):
        g = max(ground(p[0] + d * 0.9, p[1] + e * 0.9) for d in (-1, 1) for e in (-1, 1))
        yaw = math.atan2(-az, ax)
        b.box('render', (p[0], g - 0.4, p[1]), (0.74 if detail == 0 else 2.05, 1.1, 0.4), '#c9c2b4', yaw, skip=('bottom',))
        if detail == 0:
            q = middle(pond)
            v = (-az, ax) if inside((p[0] - az * 0.6, p[1] + ax * 0.6), pond) else (az, -ax)
            for k in range(7):
                a, d = k * math.tau / 7, (k + 1) * math.tau / 7
                P = lambda t: (p[0] + v[0] * 0.28 + ax * 0.26 * math.cos(t), g - 0.12 + 0.26 * math.sin(t), p[1] + v[1] * 0.28 + az * 0.26 * math.cos(t))
                beam(b, 'paint', P(a), P(d), 0.14, '#24262a')
    outer = grown(pond, 1.0)
    landing = (-4488.5, -1146.2)
    k0 = min(range(len(outer)), key=lambda k: math.dist(outer[k], landing))
    loop = [p for p in outer[k0 + 1:] + outer[:k0]]
    rail(b, solid, loop, ground, detail, 1.0, '#f4f4f0', 0.32, 'paint')
    p = mix(outer[k0], middle(pond), 0.12)
    b.box('wood', (p[0], ground(*outer[k0]) - 0.02, p[1]), (4.4, 0.36, 3.4), '#8a6a4c', 0.35)
    if detail == 0:
        solid.box('collision', (p[0], ground(*outer[k0]) + 0.1, p[1]), (4.4, 0.16, 3.4), yaw=0.35)
    name(b, (outer[k0][0] + 3.4, 0, outer[k0][1] + 1.4), 0.0, ground(*outer[k0]), 'boating', detail)
    # ---- lamps, benches, strings of bulbs, flower tubs along the walks ----
    n = 0
    for w in walks:
        for p, (ax, az) in posts(w, 9.0):
            n += 1
            sg = 1 if n % 2 else -1
            q = (p[0] - az * 3.2 * sg, p[1] + ax * 3.2 * sg)
            if near(q) < 2.4 or clearance(q, segments) < 1.5 or inside(q, pond) or near_line(q, pond) < 2 or any(math.dist(q, d[:2]) < d[2] + 1.2 for d in discs) or any(inside(q, h) or near_line(q, h) < 1.6 for _, h in halls) or abs(q[0] - R['train']['x']) < 11 and abs(q[1] - R['train']['z']) < 9 or abs(q[0] - R['coaster']['x']) < 8.6 and abs(q[1] - R['coaster']['z']) < 14.5:
                continue
            g = ground(*q)
            if n % 3 == 0:
                lamp(b, solid, q[0], g, q[1], detail, 4.4, '#e9ecee', 2, math.atan2(-az, ax))
            elif n % 3 == 1:
                bench(b, solid, q[0], g, q[1], math.atan2(az * sg, -ax * sg), detail, ('#d8322c', '#2a62b0', '#2f8a5a')[n % 9 // 3])
            elif detail < 2:
                lathe(b, 'render', q[0], q[1], [(0.42, g), (0.6, g + 0.55), (0.5, g + 0.55), (0.45, g + 0.45)], 12, '#d8a890')
                if detail == 0:
                    solid.box('collision', (q[0], g + 0.3, q[1]), (1.0, 0.6, 1.0))
                    flowers(b, q[0], g + 0.4, q[1], 0.42, FLOWERS[n % 4], 14, n)
    if detail < 2:
        for a, c in (((-4513, -1240), (-4500, -1214)), ((-4448, -1245), (-4470, -1222)), ((-4495, -1300), (-4512, -1282))):
            for q in (a, c):
                b.tube('metal', (q[0], ground(*q), q[1]), 0.07, 0.05, 5.2, 6, '#e9ecee')
                if detail == 0:
                    solid.box('collision', (q[0], ground(*q) + 1.2, q[1]), (0.2, 2.4, 0.2))
            k = 26
            for i in range(k):
                u = i / k
                q = mix(a, c, u)
                h = ground(*mix(a, c, 0.5)) + 5.1 - 1.3 * 4 * u * (1 - u)
                if detail == 0:
                    f = [(q[0] - 0.2, h, q[1]), (q[0] + 0.2, h, q[1]), (q[0], h - 0.42, q[1])]
                    tone = ('#d8322c', '#f3c62a', '#2a62b0', '#2f8a5a', '#f4f4f0')[i % 5]
                    b.face('cloth', f, tone)
                    b.face('cloth', f[::-1], tone)
    # ---- the wall, the gate on Exhibition Road ----
    apron(b, FUN_GATE, ground, segments, (0.155, -0.99), detail)
    gateway(s, (gx, gz), (ex, ez), wide, segments, detail, 'render', 5.0, ('fun', 'funEn'), '#f3c62a', '#d8322c', '#2a62b0')
    runs = compound(s, ring, segments, [(gx, gz, wide / 2 + 1.4), (-4413.5, -1296, 3.0)], [h for _, h in halls], detail, 2.1, 'render', '#e8c8a8', '#d8322c')
    if detail < 2:
        # Murals along the street: the park's own painted animals and stars, as blocks of colour.
        for i, (p, q) in enumerate(runs):
            if p[1] < -1290 and math.dist(p, q) > 2:
                w = Wall(b, p, q, max(ground(*p), ground(*q)))
                if w.n[1] > 0:
                    w = Wall(b, q, p, w.y)
                w.quad('paint', 0.3, w.length - 0.3, 0.3, 1.8, 0.14, ('#2a9ab0', '#e8962a', '#6a4aa0', '#2f8a5a')[i % 4])
                for k in range(5):
                    a = k * math.tau / 5 + math.pi / 2
                    u, t = w.length / 2, 1.05
                    b.face('paint', [w.at(u, t, 0.17), w.at(u + 0.22 * math.cos(a - 0.63), t + 0.22 * math.sin(a - 0.63), 0.17), w.at(u + 0.58 * math.cos(a), t + 0.58 * math.sin(a), 0.17), w.at(u + 0.22 * math.cos(a + 0.63), t + 0.22 * math.sin(a + 0.63), 0.17)], '#f8e27a')
    painted(s, runs, (gx + 14, gz + 2), 'funEn', 0.7, '#d8322c', detail, back='#f8e27a')
    busy = lambda p: near(p) < 4 or inside(p, pond) or near_line(p, pond) < 3 or any(math.dist(p, d[:2]) < d[2] + 4 for d in discs) or any(inside(p, h) or near_line(p, h) < 4 for _, h in halls) or abs(p[0] - R['train']['x']) < 12.5 and abs(p[1] - R['train']['z']) < 10.5 or abs(p[0] - R['coaster']['x']) < 10 and abs(p[1] - R['coaster']['z']) < 16
    trees_in(s, lists, ring, segments, 44, 71, busy, (1.0, 1.6), 6.0, 2.6)
    return b


def coaster(o, f, ground):
    """Where the little coaster's track runs: an oval with two humps. The game has the same sum."""
    a = f * math.tau
    x, z = o['x'] + o['a'] * math.cos(a), o['z'] + o['b'] * math.sin(a)
    return (x, ground(o['x'], o['z']) + 2.1 + 1.35 * math.cos(2 * a) + 0.35 * math.sin(3 * a), z)


def name(b, at, yaw, y, key, detail):
    """A ride's name on two posts."""
    if detail == 2:
        return
    x, z = at[0], at[2]
    c, sn = math.cos(yaw), math.sin(yaw)
    wide = 3.4
    for u in (-wide / 2, wide / 2):
        b.box('paint', (x + c * u, y + 1.5, z - sn * u), (0.12, 3.0, 0.12), '#f4f4f0', yaw, skip=('bottom',))
    for back in (0, 1):
        k = -1 if back else 1
        w = Wall(b, (x - c * wide / 2 * k, z + sn * wide / 2 * k), (x + c * wide / 2 * k, z - sn * wide / 2 * k), y)
        w.slab('paint', 0, w.length, 2.2, 3.05, 0.07, '#d8322c')
        w.write(key, w.length / 2, 2.4, min(0.46, 3.0 / max(1, SIGNS[key]['w'] / SIGNS[key]['h']) if isinstance(SIGNS.get(key), dict) and 'w' in SIGNS[key] else 0.32), 0.1, '#ffffff')


def clears(name_):
    if name_ == 'ratnapark':
        return [[list(p) for p in outline_of('ratnapark', RATNA)], [[-4999.4, -1757.5], [-4994.85, -1759.8], [-4991.41, -1752.88], [-4996.01, -1750.62]]]
    return [[list(p) for p in outline_of('funpark', FUN)]]


def grounds(name_):
    return [[list(p) for p in outline_of(name_, RATNA if name_ == 'ratnapark' else FUN)]]


def drives(name_):
    if name_ == 'ratnapark':
        return [mouth(*RATNA_GATE, 6), mouth(-4993.2, -1746.5, 0.1, 1.0, 3, 4)]
    return [mouth(*FUN_GATE, 9), mouth(-4413.5, -1296, 0.2, 1.0, 5, 6)]


SITES = [('ratnapark', ratnapark, [-5004, -1862, -4818, -1682]), ('funpark', funpark, [-4557, -1320, -4408, -1084])]
