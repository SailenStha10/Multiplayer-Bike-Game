# Singha Durbar, the Federal Parliament, the Supreme Court and Shital Niwas (the President's Office).
#
# Measured: every footprint from OpenStreetMap, except Shital Niwas, which the map leaves out: its
# courtyard palace is read off the Google Open Buildings 2.5D survey (2023, CC BY 4.0), to about
# 2 m. Roof heights follow the same survey, to about a metre.
# ESTIMATED from photos (CREDITS.md): storeys, windows, columns, colours, gates. They are shown whole,
# as before the fires of September 2025, and the Parliament as finished.
# NOT SEEN in any photo: the backs and courtyards; which Parliament block carries the dome; everything
# at the Parliament but one side; the palace's other fronts but one, whose side is not known.
import json, math
from common import DATA, Build, clearance, inside
from facade import GREEN_WOOD, Site, Wall, balustrade, boundary, column, cornice, flag, lawn, outline, row, window
from parks import lathe

CIVIC = json.load(open(f'{DATA}/civic.json'))
WHITE, CREAM, SHADE, GILT, TILE = '#f1eee6', '#ddd8ca', '#4b4a48', '#d3a62c', '#d08064'


def tree(site, lists, x, z, size=1.0, shrub=False):
    if site.detail:
        return
    lists['shrubs' if shrub else 'trees'].append([round(x, 1), round(z, 1), size])
    if not shrub:
        site.solid.box('collision', (x, site.ground(x, z) + 1.2, z), (0.45, 2.4, 0.45))


# ---------------------------------------------------------------- Singha Durbar
PALACE, PALACE_TURN = (-4013, -873), math.atan2(11.9, 56)


def palace_front(w, detail):
    """The garden front: an arcade, two storeys of paired columns, an attic with round windows."""
    n = max(2, round(w.length / 5.2))
    bay = w.length / n
    for k in range(n):
        u = (k + 0.5) * bay
        if detail < 2:
            w.arch('paint', u, 0.5, 2.5, 2.2, 0.05, '#2b2c2e')
            w.arch('paint', u, 6.0, 1.7, 2.6, 0.05, SHADE)
            window(w, u, 10.2, 1.4, 1.9, detail, WHITE, shutters=GREEN_WOOD)
            w.arch('paint', u, 14.9, 1.35, 1.1, 0.06, GREEN_WOOD)
        else:
            w.quad('paint', u - 1.2, u + 1.2, 0.5, 3.8, 0.05, '#4a4b4c')
            w.quad('paint', u - 0.8, u + 0.8, 6, 12, 0.05, '#73736f')
        if detail == 0:
            for r, y, h, wide in ((0.22, 0.5, 2.2, 2.5), (0.18, 14.9, 1.1, 1.35)):
                for i in range(8):
                    a0, a1 = i * math.pi / 8, (i + 1) * math.pi / 8
                    f = [(math.cos(a) * (wide / 2 + g), y + h + math.sin(a) * (wide / 2 + g)) for a, g in ((a0, 0), (a0, r), (a1, r), (a1, 0))]
                    w.b.face('render', [w.at(u + p, q, 0.12) for p, q in f], WHITE)
    for k in range(n + 1):
        u = min(w.length - 0.7, max(0.7, k * bay))
        w.slab('render', u - 0.65, u + 0.65, 0, 5.0, 1.0, WHITE)
        for d in (-0.38, 0.38) if detail < 2 else (0,):
            x, y, z = w.at(u + d, 5.4, 0.62)
            column(w.b, x, y, z, 0.3, 8.0, detail, WHITE)
    w.slab('render', -1.1, w.length + 1.1, 4.9, 5.4, 1.15, CREAM)
    w.slab('render', -1.1, w.length + 1.1, 13.4, 14.3, 1.15, CREAM)
    if detail == 0:
        for k in range(int(w.length / 0.5)):
            w.slab('render', k * 0.5 + 0.12, k * 0.5 + 0.26, 5.4, 6.2, 1.05, WHITE, 0.95)
        w.slab('render', 0, w.length, 6.2, 6.35, 1.1, WHITE, 0.9)


def palace_side(w, detail, high):
    """The plainer fronts: courses of white stucco and green casements, four floors on a basement."""
    floors = [2.0, 5.9, 9.7] + ([14.0] if high > 15 else [])
    for y in floors:
        row(w, y, 1.35, 2.1, 4.1, detail, WHITE, shutters=GREEN_WOOD, head='gable' if y == 5.9 else None, band='#7e9086')
    if detail == 0:
        for k in range(7):
            w.slab('render', 0, w.length, 1.2 + k * 0.62, 1.26 + k * 0.62, 0.05, CREAM)
        row(w, 0.35, 1.0, 0.45, 4.1, 1, WHITE)


def singha_durbar(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, PALACE, PALACE_TURN, detail)
    base = max(ground(*s.p(u, v)) for u in (-45, 40) for v in (-55, 48)) + 0.3
    blocks = [  # u0, u1, v0, v1, height: the west, east, north and south ranges round the courtyard
        (-39.5, -26.1, -54.6, 47.8, 17.4), (28.4, 40.0, -56.1, 47.6, 17.4), (-26.1, 28.4, -39.7, -28.0, 14.6), (-26.1, 28.4, 18.7, 31.2, 13.6)]
    for i, (u0, u1, v0, v1, high) in enumerate(blocks):
        ring = [s.p(u0, v1), s.p(u1, v1), s.p(u1, v0), s.p(u0, v0)]
        low = min(ground(*q) for q in ring) - 0.6
        walls, y = s.raised(ring, high, 'render', WHITE, base)
        for w in walls:
            w.quad('stone', 0, w.length, low - y, 0, 0, '#b5b0a5')
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), y).quad('collision', 0, w.length, low - y, 0, 0, WHITE)
        for k, w in enumerate(walls):
            if i == 0 and k == 3:
                palace_front(w, detail)
            else:
                palace_side(w, detail, high)
        if detail < 2:
            cornice(walls, 13.0 if high > 15 else high - 1, 0.7, 0.55, CREAM)
        cornice(walls, high - 0.45, 0.45, 0.45, CREAM)
        balustrade(walls, high, detail, WHITE)
        if i < 2:
            s.hip(u0 + 1.6, u1 - 1.6, v0 + 1.6, v1 - 1.6, y + high + 0.1, 3.4, 0.0, TILE)
    # The middle of the garden front stands forward, under a pediment.
    walls, y = s.block(-45.6, -39.5, -18.8, 12.0, 14.3, 'render', WHITE, base)
    for w in walls:
        w.quad('stone', 0, w.length, -4, 0, 0, '#b5b0a5')
    palace_front(walls[3], detail)
    walls[3].gable('render', 4, walls[3].length - 4, 14.75, 3.6, 0.6, WHITE, CREAM, -5.5)
    balustrade(walls[3:4], 14.3, detail, WHITE)
    f = walls[3].at(walls[3].length / 2, 18.2, -2)
    flag(b, f[0], f[2], f[1], 7, detail)
    # A porch in the middle of the east front.
    e = Wall(b, s.p(40.0, 1.0), s.p(40.0, -11.0), base)
    e.slab('render', 0, 12, 3.9, 4.5, 4.2, CREAM)
    for u in (0.5, 1.4, 5.0, 7.0, 10.6, 11.5):
        x, y, z = e.at(u, 0, 3.8)
        column(b, x, y, z, 0.28, 3.9, detail, WHITE)
    e.slab('stone', -1, 13, -3, 0, 4.8, '#b9b4a8')
    singha_gate(s, world, lists)
    # The garden: two long pools between lawns, on the way in.
    garden = Site(b, solid, ground, (-4128, -903), math.atan2(20, 100), detail)
    pools(garden, lists, world)
    return b


def pools(g, lists, world):
    segments = world.near((-4260, -960, -4050, -840), 10)
    y = max(ground_at for ground_at in (g.ground(*g.p(u, 0)) for u in (-34, 34))) + 0.12
    for v in (-4.2, 4.2):
        for u0, u1 in ((-34, -2), (2, 34)):
            g.b.face('glass', [(g.p(u, w)[0], y + 0.3, g.p(u, w)[1]) for u, w in ((u0, v + 2.6), (u1, v + 2.6), (u1, v - 2.6), (u0, v - 2.6))], '#ffffff')
            ring = [g.p(u0, v + 2.6), g.p(u1, v + 2.6), g.p(u1, v - 2.6), g.p(u0, v - 2.6)]
            for a, c in zip(ring, ring[1:] + ring[:1]):
                w = Wall(g.b, a, c, y)
                w.slab('stone', -0.4, w.length + 0.4, -1.5, 0.45, 0.4, '#c9c4b8')
                if g.detail == 0:
                    Wall(g.solid, a, c, y).slab('collision', -0.4, w.length + 0.4, -1.5, 0.45, 0.4, '#ffffff')
    lawn(g.b, [g.p(u, v) for u, v in ((-58, -26), (50, -26), (50, 26), (-58, 26))], g.ground, segments, clearance, g.detail)
    for k in range(18):
        for v in (-21, 21, -12.5, 12.5):
            u = -40 + k * 5
            x, z = g.p(u, v)
            if clearance((x, z), segments) > 3:
                tree(g, lists, x, z, 1.0 if abs(v) > 20 and k % 2 else 0.8, shrub=not (abs(v) > 20 and k % 2))


def singha_gate(s, world, lists):
    """The west gate: two domed lodges and a gabled arch over the road, in a curved range of rooms."""
    b, detail, ground = s.b, s.detail, s.ground
    segments = world.near((-4300, -1000, -4170, -820), 20)
    # The gate's outline narrows here; its long side looks west over the junction.
    a, c = (-4252.8, -918.2), (-4248.0, -939.2)
    w0 = Wall(b, a, c, 0)
    # Wall fronts lie to the left of their run, seen from above: west needs a to be the north end.
    if w0.n[0] > 0:
        a, c = c, a
        w0 = Wall(b, a, c, 0)
    y = max(ground(*a), ground(*c)) + 0.05
    turn = math.atan2(w0.e[1], w0.e[0])
    g = Site(b, s.solid, ground, a, turn, detail)
    mid, long = w0.length / 2, w0.length
    # The road's own middle through the arch, so that the opening is over it.
    along = lambda p: (p[0] - a[0]) * w0.e[0] + (p[1] - a[1]) * w0.e[1]
    mid = along((-4249.5, -927.7))
    half = 4.1
    deep = 8.2
    for side in (-1, 1):
        u0, u1 = (mid - half - 7.4, mid - half) if side < 0 else (mid + half, mid + half + 7.4)
        walls, _ = g.block(u0, u1, -deep, 0, 10.4, 'render', WHITE, y)
        for w in walls:
            m = w.length / 2
            w.quad('stone', 0, w.length, -1.5, 0, 0.02, '#cfcabe')
            if detail < 2:
                w.arch('paint', m, 0.1, 2.1, 2.6, 0.06, '#2a2b2d')
                w.arch('paint', m, 6.9, 2.1, 0.9, 0.07, GREEN_WOOD)
                for d in (-2.3, 2.3):
                    w.arch('paint', m + d, 6.9, 0.7, 1.1, 0.07, GREEN_WOOD)
                    if detail == 0:
                        w.slab('render', m + d - 0.75, m + d + 0.75, 0, 4.6, 0.28, WHITE)
                        w.slab('paint', m + d - 0.8, m + d + 0.8, 4.6, 5.1, 0.34, '#26282b')
                        w.gable('render', m - 1.9, m + 1.9, 4.6, 0.8, 0.12, WHITE, CREAM)
        cornice(walls, 5.6, 0.5, 0.45, CREAM)
        cornice(walls, 10.0, 0.5, 0.5, CREAM)
        if detail == 0:
            for w in walls:
                for k in range(int(w.length / 0.6)):
                    w.slab('render', k * 0.6 + 0.1, k * 0.6 + 0.42, 10.5, 10.95, 0.35, WHITE, 0.1)
        # The red ribbed dome, square in plan with its corners rounded away.
        um, vm = (u0 + u1) / 2, -deep / 2
        n = (24, 16, 8)[detail]
        rings = []
        for t in range(6):
            q = t * math.pi / 10
            r, h = math.cos(q), math.sin(q)
            pts = []
            for k in range(n):
                f = -k * math.tau / n
                cu, cv = math.cos(f), math.sin(f)
                m = 1 / max(abs(cu), abs(cv)) ** 0.62
                p = g.p(um + cu * m * r * 3.6, vm - cv * -m * r * 3.9)
                pts.append((p[0], y + 10.6 + h * 3.0, p[1]))
            rings.append(pts)
        for lo, hi in zip(rings, rings[1:]):
            for k in range(n):
                j = (k + 1) % n
                b.face('paint', [lo[k], lo[j], hi[j], hi[k]], '#8d3f38' if k % 2 else '#9d4a41')
        top = g.p(um, vm)
        lathe(b, 'gilt', top[0], top[1], [(0.4, y + 13.4), (0.22, y + 13.9), (0.4, y + 14.3), (0.08, y + 14.8), (0.02, y + 15.6)], 8, GILT)
    # The arch: white rings front and back, a blue vault between them, a gable over.
    spring, rad, n = 5.6, half, 12
    for v, flip in ((0.35, False), (-deep - 0.35, True)):
        for k in range(n):
            t0, t1 = k * math.pi / n, (k + 1) * math.pi / n
            def peak(q):
                return 10.6 + 1.9 * (1 - min(1, abs(q - mid) / half))
            p0, p1 = (mid + rad * math.cos(t0), spring + rad * math.sin(t0)), (mid + rad * math.cos(t1), spring + rad * math.sin(t1))
            f = [(p0[0], p0[1]), (p0[0], peak(p0[0])), (p1[0], peak(p1[0])), (p1[0], p1[1])]
            f = [(g.p(u, v)[0], y + h, g.p(u, v)[1]) for u, h in f]
            b.face('render', f[::-1] if flip else f, WHITE)
    for k in range(n):
        t0, t1 = k * math.pi / n, (k + 1) * math.pi / n
        e0, e1 = (mid + rad * math.cos(t0), spring + rad * math.sin(t0)), (mid + rad * math.cos(t1), spring + rad * math.sin(t1))
        f = [g.p(e0[0], 0.35), g.p(e1[0], 0.35), g.p(e1[0], -deep - 0.35), g.p(e0[0], -deep - 0.35)]
        hs = (e0[1], e1[1], e1[1], e0[1])
        q = [(p[0], y + h, p[1]) for p, h in zip(f, hs)]
        b.face('render', q, '#5b86a5')
        b.face('render', q[::-1], '#5b86a5')
    for a0, a1 in ((mid - half - 0.4, mid), (mid, mid + half + 0.4)):
        h0, h1 = (10.5, 12.5) if a0 < mid - 0.1 else (12.5, 10.5)
        f = [g.p(a0, 0.6), g.p(a1, 0.6), g.p(a1, -deep - 0.6), g.p(a0, -deep - 0.6)]
        q = [(p[0], y + h, p[1]) for p, h in zip(f, (h0, h1, h1, h0))]
        b.face('render', [(x, h + 0.3, z) for x, h, z in q], CREAM)
        b.face('render', [q[0], q[1], (q[1][0], q[1][1] + 0.3, q[1][2]), (q[0][0], q[0][1] + 0.3, q[0][2])], CREAM)
        b.face('render', [q[2], q[3], (q[3][0], q[3][1] + 0.3, q[3][2]), (q[2][0], q[2][1] + 0.3, q[2][2])], CREAM)
    # The gilded gates, standing open along the sides of the passage.
    if detail < 2:
        for side in (-1, 1):
            u = mid + side * (half - 0.18)
            for k in range(14 if detail == 0 else 5):
                v = -0.6 - k * (3.6 / (13 if detail == 0 else 4))
                p = g.p(u, v)
                b.box('gilt', (p[0], y + 2.0, p[1]), (0.05, 3.8 + 0.5 * math.sin(k / 13 * math.pi), 0.05), GILT, -turn)
            for h in (0.25, 1.4, 3.6):
                p = g.p(u, -2.4)
                b.box('gilt', (p[0], y + h, p[1]), (0.07, 0.09, 3.7), GILT, -turn)
    # The curved range of rooms on both sides, one storey with a balustrade.
    ring = outline(CIVIC['gate'])
    for p, q in zip(ring, ring[1:] + ring[:1]):
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        if -half - 7.6 < along(m) - mid < half + 7.6 and math.dist(m, g.p(mid, -4)) < 14:
            continue
        if min(clearance(p, segments), clearance(q, segments), clearance(m, segments)) < 0.4:
            continue
        low = min(ground(*p), ground(*q))
        w = Wall(b, p, q, max(ground(*p), ground(*q)))
        w.quad('render', 0, w.length, low - w.y - 0.5, 4.4, 0, WHITE)
        if detail < 2:
            w.slab('render', -0.1, w.length + 0.1, 4.0, 4.4, 0.35, CREAM)
            balustrade([w], 4.4, detail, WHITE)
            if w.length > 4:
                w.arch('paint', w.length / 2, 0.3, 1.2, 1.9, 0.05, GREEN_WOOD)
        if detail == 0:
            Wall(s.solid, p, q, w.y).quad('collision', 0, w.length, low - w.y - 0.5, 5, 0, WHITE)
    b.face('concrete', [(p[0], ground(*p) + 4.4, p[1]) for p in ring], '#a8a39a')
    # King Prithvi Narayan Shah on his pillar, in the middle of the junction outside.
    x, z = -4278.6, -935.3
    h = ground(x, z)
    b.box('stone', (x, h + 0.2, z), (1.7, 0.6, 1.7), '#d8d4ca', -turn)
    b.tube('stone', (x, h + 0.5, z), 0.62, 0.42, 3.6, (8, 6, 4)[detail], '#2f3431')
    b.tube('stone', (x, h + 4.1, z), 0.45, 0.8, 0.8, (12, 8, 4)[detail], '#26282a')
    if detail < 2:
        b.tube('metal', (x, h + 4.9, z), 0.36, 0.24, 1.1, 8, '#4d3d2f')
        b.tube('metal', (x, h + 6.0, z), 0.32, 0.22, 0.75, 8, '#4d3d2f')
        b.blob('metal', (x, h + 7.0, z), 0.2, '#4d3d2f', seed=2, squash=1.2)
        b.tube('metal', (x, h + 7.35, z), 0.7, 0.05, 0.3, 10, '#4d3d2f')
        b.box('metal', (x - 0.35, h + 6.7, z), (0.12, 1.1, 0.12), '#4d3d2f')
    if detail == 0:
        s.solid.box('collision', (x, h + 1.5, z), (1.3, 3, 1.3), yaw=-turn)
        # The ring wall, white in front of the gate and brick round the back.
    wall = CIVIC['wall']
    segments = world.near((-4300, -1230, -3540, -350), 20)
    boundary(s, wall, segments, clearance, 2.6, 'render', '#e4dfd3', WHITE, gates=[(-4250, -928, 26)], step=8.0)


# ---------------------------------------------------------------- the Federal Parliament
PARLIAMENT, PARLIAMENT_TURN = (-3860, -1000), math.atan2(15.1, 67.2)
BRICK, TIMBER, ROOF = '#ddd2c0', '#6b4630', '#ea9a78'


def brick_wing(s, u0, u1, v0, v1, high, rise=3.4, roof=True, deck=0.0):
    """Red brick, timber string courses and struts, tiled roof with deep eaves."""
    detail = s.detail
    walls, y = s.block(u0, u1, v0, v1, high, 'brick', BRICK, cap=not roof)
    floors = max(1, round(high / 3.6))
    step = high / floors
    for w in walls:
        for k in range(floors):
            row(w, k * step + 1.0, 1.25, 1.75, 3.4, detail, TIMBER, frame='#4a3022', mat='wood', band='#5a4a42')
            if k and detail < 2:
                w.slab('wood', 0, w.length, k * step + 0.1, k * step + 0.32, 0.12, TIMBER)
        if detail == 0:
            for k in range(int(w.length / 3.4) + 1):
                u = min(w.length - 0.1, k * 3.4 + 0.1)
                # A slanted strut under the eave.
                f = [w.at(u - 0.08, high - 1.7, 0.02), w.at(u + 0.08, high - 1.7, 0.02), w.at(u + 0.08, high - 0.25, 1.15), w.at(u - 0.08, high - 0.25, 1.15)]
                s.b.face('wood', f, TIMBER)
                s.b.face('wood', f[::-1], TIMBER)
    if roof:
        s.hip(u0, u1, v0, v1, y + high + 0.28, rise, 1.4, ROOF, TIMBER, deck=deck)
    return walls, y


def parliament(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, PARLIAMENT, PARLIAMENT_TURN, detail)
    # The chamber of the House of Representatives, under the dome.
    _, y = brick_wing(s, -44.6, 7.0, -30.6, 21.2, 15.5, 3.2, deck=9.0)
    x, z = s.p(-18.8, -4.7)
    top, r, sides = y + 15.5 + 3.4, 14.5, (40, 24, 12)[detail]
    lathe(b, 'render', x, z, [(r + 0.5, top), (r + 0.5, top + 0.5), (r, top + 0.6), (r, top + 2.2), (r + 0.5, top + 2.4), (r + 0.5, top + 2.8), (r, top + 2.9)], sides, '#cfcdc6')
    dome = [(r * math.cos(k * math.pi / 20), top + 2.9 + 10.5 * math.sin(k * math.pi / 20)) for k in range(10)] + [(1.2, top + 13.4)]
    lathe(b, 'render', x, z, dome, sides, '#a7aaaa')
    if detail == 0:
        # Ribs down the dome and windows round its drum.
        for k in range(20):
            a = k * math.tau / 20
            t = (-math.sin(a), math.cos(a))
            for (r0, y0), (r1, y1) in zip(dome, dome[1:]):
                f = [(x + math.cos(a) * (q + 0.1) + t[0] * d, h + 0.05, z + math.sin(a) * (q + 0.1) + t[1] * d) for q, h, d in ((r0, y0, 0.14), (r0, y0, -0.14), (r1, y1, -0.1), (r1, y1, 0.1))]
                b.face('render', f, '#8f9393')
    lathe(b, 'metal', x, z, [(1.5, top + 13.2), (1.5, top + 13.9), (1.0, top + 14.1), (1.2, top + 14.9), (0.4, top + 15.5), (0.6, top + 16.0), (0.05, top + 18.0)], (12, 8, 6)[detail], '#5c5f60')
    # The entrance, a tall porch of grey columns on the west.
    walls, y = brick_wing(s, -64.0, -44.6, -23.4, 14.9, 12.5, 3.0)
    w = walls[3]
    w.slab('render', 5, w.length - 5, 9.2, 10.4, 3.6, '#c58a70')
    for k in range(8):
        u = 6 + (w.length - 12) * k / 7
        px, _, pz = w.at(u, 0, 3.0)
        b.box('render', (px, (ground(px, pz) - 0.3 + y + 9.2) / 2, pz), (0.95, y + 9.5 - ground(px, pz), 0.95), '#a5a39c', -PARLIAMENT_TURN)
        if detail == 0:
            solid.box('collision', (px, y + 2, pz), (0.95, 6, 0.95), yaw=-PARLIAMENT_TURN)
    w.quad('glass', 7, w.length - 7, 0.2, 8.6, 0.15, '#ffffff')
    for k in range(4):
        w.slab('stone', 5 - k * 0.3, w.length - 5 + k * 0.3, -1.2, -0.16 * k, 3.9 + k * 0.42, '#c4bfb4')
    # The House's wings to the east.
    brick_wing(s, 7.0, 17.0, -23.5, 21.3, 13)
    brick_wing(s, 17.0, 55.7, 8.9, 21.3, 13)
    brick_wing(s, 17.0, 55.8, -23.5, -17.4, 9, 1.8)
    brick_wing(s, 30.8, 37.6, -36.9, -23.5, 9, 1.8)
    # The second square: four ranges round a courtyard.
    brick_wing(s, 60.9, 121.2, -27.3, -14.2, 14)
    brick_wing(s, 60.9, 121.2, -0.5, 24.5, 14, 4)
    brick_wing(s, 60.9, 71.2, -14.2, -0.5, 14)
    brick_wing(s, 110.0, 121.2, -14.2, -0.5, 14)
    # Offices: the long wing, and the blocks north, south, east and west.
    brick_wing(s, 121.3, 203.8, -26.8, -10.8, 14)
    brick_wing(s, 122.4, 216.6, -78.4, -56.2, 15.5, 4)
    brick_wing(s, 80.4, 117.8, -75.0, -49.3, 15.5, 4)
    brick_wing(s, 217.5, 231.6, -82.0, -65.0, 10)
    brick_wing(s, 125.0, 203.8, 5.7, 21.7, 10)
    brick_wing(s, 250.3, 273.3, -78.4, 71.4, 13, 3.6)
    brick_wing(s, -144.7, -63.1, -76.7, -51.7, 11)
    brick_wing(s, -61.2, -12.9, -81.2, -65.0, 11)
    brick_wing(s, -63.1, -32.0, -61.8, -33.4, 10)
    segments = world.near((-4010, -1120, -3560, -920), 10)
    for u0, u1, v0, v1 in ((-108, -72, -28, 32), (-60, 200, 26, 38), (16, 78, -47, -40), (128, 216, -52, -31), (128, 200, -7, 3)):
        lawn(b, [s.p(u0, v0), s.p(u1, v0), s.p(u1, v1), s.p(u0, v1)], ground, segments, clearance, detail)
    if detail == 0:
        for k in range(26):
            for v in (31.5, -44):
                x, z = s.p(-60 + k * 7, v)
                if clearance((x, z), segments) > 2.5 and not (v < 0 and 20 < -60 + k * 7 < 125):
                    tree(s, lists, x, z, 0.9, shrub=k % 3 > 0)
    p = s.p(-78, -4)
    flag(b, p[0], p[1], ground(*p), 14, detail)
    return b


# ---------------------------------------------------------------- the Supreme Court
COURT, COURT_TURN = (-4270, -752), math.atan2(4.8, 21.8)
SALMON, SALMON_TRIM, COURT_ROOF = '#d99c7c', '#8d4c38', '#7d5040'


def court(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, COURT, COURT_TURN, detail)
    ranges = [(2.5, 15.3, -51.5, 49.8), (-12.2, 2.5, -51.5, -38.7), (-12.2, 2.5, 35.5, 49.8)]
    base = max(ground(*s.p(u, v)) for u in (-12, 15) for v in (-51, 49)) + 0.3
    for i, (u0, u1, v0, v1) in enumerate(ranges):
        walls, y = s.block(u0, u1, v0, v1, 11.6, 'render', SALMON, base, cap=False)
        for k, w in enumerate(walls):
            w.quad('stone', 0, w.length, -3.5, 0, 0, '#a59d92')
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), y).quad('collision', 0, w.length, -3.5, 0, 0, SALMON)
            front = i == 0 and k == 3
            for f in range(3):
                # Pairs of white casements between brown posts.
                row(w, f * 3.75 + 1.0, 1.7, 1.75, 2.35, detail, SALMON_TRIM, edge=1.0, frame='#f4f1ea', band='#b5aaa2', skip=[(45.0, 57.8)] if front else ())
                if f and detail < 2:
                    w.slab('render', 0, w.length, f * 3.75 - 0.1, f * 3.75 + 0.2, 0.28, SALMON_TRIM)
        s.hip(u0, u1, v0, v1, y + 12.2, 2.6, 1.5, COURT_ROOF, '#5b3526')
        for w in walls:
            w.quad('render', 0, w.length, 11.6, 12.2, -0.3, '#5b3526')
    # The stair tower over the entrance: a dark carved panel between salmon piers, a broad low roof.
    walls, y = s.block(-3.7, 4.5, -5.6, 5.4, 16.2, 'render', '#e2a88a', base, cap=False)
    w = walls[3]
    for w_ in walls:
        w_.quad('stone', 0, w_.length, -3.5, 0, 0, '#a59d92')
    n = 10
    pts = [(2.0 + 7.0 * k / n, 0.9 * math.sin(math.pi * k / n) + 0.1) for k in range(n + 1)]
    for (p, d), (q, e) in zip(pts, pts[1:]):
        b.face('wood', [w.at(p, 5.4, d), w.at(q, 5.4, e), w.at(q, 15.2, e), w.at(p, 15.2, d)], '#80543f')
    if detail == 0:
        for k in range(14):
            for (p, d), (q, e) in zip(pts, pts[1:]):
                b.face('wood', [w.at(p, 5.7 + k * 0.68, d + 0.05), w.at(q, 5.7 + k * 0.68, e + 0.05), w.at(q, 5.85 + k * 0.68, e + 0.05), w.at(p, 5.85 + k * 0.68, d + 0.05)], '#a37358')
    s.hip(-3.7, 4.5, -5.6, 5.4, y + 16.4, 1.5, 2.0, COURT_ROOF, '#4a2c20')
    # The canopy with the court's name.
    w.slab('render', -2.2, w.length + 2.2, 3.9, 4.6, 5.0, '#b56f55')
    w.write('court', w.length / 2, 4.75, 1.25, 5.05, '#e8c531')
    if detail < 2:
        for u in (-1.6, w.length + 1.6):
            p = w.at(u, 0, 4.4)
            b.box('render', (p[0], y + 1.2, p[2]), (0.7, 5.4, 0.7), SALMON, -COURT_TURN)
            if detail == 0:
                solid.box('collision', (p[0], y + 1.2, p[2]), (0.7, 5.4, 0.7), yaw=-COURT_TURN)
        w.quad('glass', 2.2, w.length - 2.2, 0.1, 3.2, 0.1, '#ffffff')
    for k in range(3):
        w.slab('stone', 0 - k * 0.3, w.length + k * 0.3, -3, -0.15 * k, 5.2 + k * 0.4, '#b7a596')
    segments = world.near((-4340, -830, -4230, -680), 10)
    lawn(b, [s.p(-28, -49), s.p(-14, -49), s.p(-14, 49), s.p(-28, 49)], ground, segments, clearance, detail)
    lawn(b, [s.p(-15, -36), s.p(-10, -36), s.p(-10, 33), s.p(-15, 33)], ground, segments, clearance, detail, 3.0)
    # The lawn before it, with clipped bushes, and the flag.
    if detail == 0:
        for k in range(17):
            for u in (-9.5, -21.0):
                x, z = s.p(u, -34 + k * 4.2)
                if abs(-34 + k * 4.2) > 6 and clearance((x, z), segments) > 2:
                    tree(s, lists, x, z, 0.9, shrub=u > -20 or k % 2 == 0)
    p = s.p(-15, 9)
    flag(b, p[0], p[1], ground(*p), 13, detail)
    boundary(s, [s.p(-29, -50), s.p(-29, 50)], segments, clearance, 1.3, 'brick', BRICK, '#c9b8a6', gates=[(*s.p(-29, 0), 7)], step=5.0)
    return b


# ---------------------------------------------------------------- Shital Niwas
# Read off the height survey: the front's middle, and the angle the ring wall also has.
SHITAL, SHITAL_TURN = (-3747.6, -4736.0), math.atan2(0.225, 0.974)
RED, OCHRE = '#96382f', '#cf9d3f'


def shital_niwas(detail, ground, solid, data, world, lists):
    b = Build()
    # u runs west to east here, so the front is the east wall at u = 0; v runs north to south.
    s = Site(b, solid, ground, SHITAL, SHITAL_TURN, detail)
    base = max(ground(*s.p(u, v)) for u in (-70, 0) for v in (-40, 40)) + 0.35
    ranges = [(-14, 0, -40, 40, 13.0), (-56, -14, -29, -15.5, 12.0), (-56, -14, 22, 36, 12.6), (-70, -56, -29, 36, 13.0)]
    for i, (u0, u1, v0, v1, high) in enumerate(ranges):
        walls, y = s.block(u0, u1, v0, v1, high, 'render', RED, base)
        for k, w in enumerate(walls):
            w.quad('stone', 0, w.length, -3.5, 0, 0, '#b0a596')
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), y).quad('collision', 0, w.length, -3.5, 0, 0, RED)
            front = i == 0 and k == 1
            for y0, h in ((0.9, 2.3), (4.9, 2.4), (9.2, 1.8)):
                row(w, y0, 1.35, h, 3.6, detail, OCHRE, frame='#f2efe7', head='gable' if y0 == 4.9 else None, band='#a98f77', skip=[(27.5, 52.5)] if front else ())
            for y0, h, out in ((4.0, 0.35, 0.25), (8.0, 0.75, 0.55), (high - 0.7, 0.7, 0.5)):
                w.slab('render', -out, w.length + out, y0, y0 + h, out, OCHRE)
            if detail == 0:
                for u in [q for q in (0.6, 9.0, w.length - 9.0, w.length - 0.6) if 0 < q < w.length]:
                    w.slab('render', u - 0.45, u + 0.45, 0, 8.0, 0.22, OCHRE)
        for w in walls:
            w.slab('render', 0, w.length, high, high + 0.75, 0.05, RED, -0.3)
            w.slab('render', -0.1, w.length + 0.1, high + 0.75, high + 0.95, 0.15, OCHRE, -0.4)
    # The middle: an arcade, tall columns over it, a pediment with the name, a raised block behind.
    walls, y = s.block(-13.0, 0.9, -12.5, 12.5, 14.6, 'render', RED, base)
    w = walls[1]
    w.quad('stone', 0, w.length, -3.5, 0, 0, '#b0a596')
    for k in range(5):
        u = 2.5 + 5 * k
        if detail < 2:
            w.arch('paint', u, 0.1, 2.2, 1.7, 0.06, '#3a2521')
            window(w, u, 5.0, 1.8, 2.5, detail, OCHRE, frame='#f2efe7')
    for u in (0.5, 5, 10, 15, 20, 24.5):
        w.slab('render', u - 0.5, u + 0.5, 0, 4.0, 0.5, OCHRE)
        for d in (-0.3, 0.3) if detail < 2 else (0,):
            p = w.at(u + d, 4.4, 0.32)
            column(b, *p, 0.22, 4.0, detail, OCHRE)
    w.slab('render', -0.3, w.length + 0.3, 3.9, 4.4, 0.7, OCHRE)
    w.slab('render', -0.3, w.length + 0.3, 8.3, 9.3, 0.7, OCHRE)
    w.gable('render', 4.5, 20.5, 9.8, 2.7, 0.35, RED, OCHRE)
    w.write('president', 12.5, 10.15, 1.0, 0.45, '#f6f1e2')
    cornice(walls, 14.1, 0.5, 0.45, OCHRE)
    w.slab('render', 9.5, 15.5, 14.6, 16.2, 0.1, RED, -2)
    w.slab('render', 9.2, 15.8, 16.2, 16.5, 0.3, OCHRE, -2.2)
    p = w.at(12.5, 16.4, -1)
    flag(b, p[0], p[2], p[1], 5, detail)
    # Two little roof lanterns.
    for v in (-26, 26):
        s.block(-9, -4, v - 2.5, v + 2.5, 1.7, 'render', RED, base + 13.0, hard=False)
        s.hip(-9, -4, v - 2.5, v + 2.5, base + 14.9, 0.7, 0.7, '#8b8f92', '#8b8f92', mat='metal')
    segments = world.near((-3900, -4860, -3550, -4580), 10)
    lawn(b, [s.p(u, v) for u, v in ((8, -60), (100, -60), (100, 60), (8, 60))], ground, segments , lambda p, q: clearance(p, q) if inside(p, CIVIC['presidentWall'][:-1]) else -9, detail)
    # The round garden before the front: a fountain, flower beds and flagpoles.
    x, z = -3703, -4727
    h = ground(x, z)
    lathe(b, 'stone', x, z, [(4.6, h - 0.4), (4.6, h + 0.7), (4.1, h + 0.75), (4.1, h + 0.45)], (24, 16, 8)[detail], '#c9beae')
    b.face('glass', [(x + 4.1 * math.cos(-k * math.tau / 16), h + 0.5, z + 4.1 * math.sin(-k * math.tau / 16)) for k in range(16)], '#ffffff')
    if detail < 2:
        lathe(b, 'metal', x, z, [(0.7, h + 0.4), (0.35, h + 1.2), (0.3, h + 1.9), (1.5, h + 2.2), (1.5, h + 2.3), (0.2, h + 2.35), (0.2, h + 3.2), (0.8, h + 3.4), (0.1, h + 3.5), (0.05, h + 4.0)], 12, '#3d6b5c')
    if detail == 0:
        solid.tube('collision', (x, h - 0.4, z), 4.6, 4.6, 1.2, 12)
        for k in range(24):
            a = k * math.tau / 24
            for r, shrub in ((9, True), (19, k % 3 > 0)):
                p = (x + r * 1.25 * math.cos(a), z + r * math.sin(a))
                if clearance(p, segments) > 2:
                    tree(s, lists, *p, 0.8, shrub=shrub)
        for k in range(24):
            tree(s, lists, *s.p(-78, -64 + k * 5.2), 1.2)
    for v in (-15, -9, 9, 15):
        p = s.p(24, v)
        if clearance(p, segments) > 1:
            flag(b, *p, ground(*p), 12, detail)
    # The gate on Maharajgunj road: two red drums with lanterns on top, white walls curving away.
    # The map's wall runs along the edge of the road as the game draws it: set 5 m back here.
    ring = [tuple(p) for p in CIVIC['presidentWall'][:-1]]
    front = max(range(len(ring)), key=lambda k: math.dist(ring[k], ring[(k + 1) % len(ring)]) if ring[k][0] + ring[(k + 1) % len(ring)][0] > -7330 else 0)
    p0, p1 = ring[front], ring[(front + 1) % len(ring)]
    long = math.dist(p0, p1)
    inward = ((p1[1] - p0[1]) / long, -(p1[0] - p0[0]) / long)
    if inward[0] > 0:
        inward = (-inward[0], -inward[1])
    p0, p1 = [(p[0] + inward[0] * 5, p[1] + inward[1] * 5) for p in (p0, p1)]
    ring[front], ring[(front + 1) % len(ring)] = p0, p1
    way = (-3663.4 + 3624.1, -4712.3 + 4701.1)
    # Where the drive crosses it.
    d = (p1[0] - p0[0], p1[1] - p0[1])
    t = ((p0[0] + 3624.1) * d[1] - (p0[1] + 4701.1) * d[0]) / (way[0] * d[1] - way[1] * d[0])
    q = (-3624.1 + way[0] * t, -4701.1 + way[1] * t)
    long = math.hypot(*way)
    way = (way[0] / long, way[1] / long)
    for side in (-1, 1):
        x, z = q[0] + d[0] / math.hypot(*d) * side * 5.6, q[1] + d[1] / math.hypot(*d) * side * 5.6
        h = ground(x, z)
        b.tube('render', (x, h - 0.3, z), 1.45, 1.4, 1.0, 8, '#efece4')
        b.tube('render', (x, h + 0.7, z), 1.3, 0.85, 5.2, (8, 8, 6)[detail], '#a02f28')
        b.tube('render', (x, h + 5.9, z), 0.9, 1.25, 0.9, 8, OCHRE)
        b.tube('lamp', (x, h + 6.8, z), 0.85, 0.95, 1.1, 8, '#f3f0e4')
        b.tube('metal', (x, h + 7.9, z), 1.25, 0.1, 0.6, 8, '#4c5254')
        if detail == 0:
            solid.tube('collision', (x, h - 0.3, z), 1.45, 1.2, 4, 8)
    boundary(s, ring + ring[:1], segments, clearance, 2.7, 'render', '#efebe1', OCHRE, gates=[(*q, 6.5)], step=4.0)
    return b


def grounds(name):
    """Where the street's poles, wires and drains stay away."""
    turned = lambda origin, turn, u0, u1, v0, v1: [list(Site(None, None, None, origin, turn, 0).p(u, v)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
    if name == 'singha-durbar':
        return [turned(PALACE, PALACE_TURN, -300, 60, -75, 62)]
    if name == 'parliament':
        return [turned(PARLIAMENT, PARLIAMENT_TURN, -152, 246, -84, 60)]
    if name == 'shital-niwas':
        return [[list(p) for p in CIVIC['presidentWall'][:-1]], turned(SHITAL, SHITAL_TURN, 60, 145, -40, 60)]
    return []


def clears(name):
    grow = 1.5
    def rects(origin, turn, items):
        s = Site(None, None, None, origin, turn, 0)
        return [[list(s.p(u, v)) for u, v in ((u0 - grow, v0 - grow), (u1 + grow, v0 - grow), (u1 + grow, v1 + grow), (u0 - grow, v1 + grow))] for u0, u1, v0, v1 in items]
    if name == 'singha-durbar':
        return rects(PALACE, PALACE_TURN, [(-46, 41, -57, 49)]) + [[list(p) for p in outline(CIVIC['gate'])]] + rects((-4128, -903), math.atan2(20, 100), [(-60, 50, -24, 24)])
    if name == 'parliament':
        return rects(PARLIAMENT, PARLIAMENT_TURN, [(-64, 122, -37, 25), (121, 204, -27, 22), (80, 232, -82, -49), (250, 273.5, -78.5, 71.5), (-150, -12, -82, -33)])
    if name == 'supreme-court':
        return rects(COURT, COURT_TURN, [(-29, 15.4, -51.5, 49.8)])
    return [[list(p) for p in CIVIC['presidentWall'][:-1]]]


# Name, builder, the ground it covers.
SITES = [('singha-durbar', singha_durbar, [-4300, -1215, -3560, -365]), ('parliament', parliament, [-4012, -1125, -3570, -880]),
         ('supreme-court', court, [-4311, -810, -4240, -695]), ('shital-niwas', shital_niwas, [-3892, -4848, -3565, -4590])]
