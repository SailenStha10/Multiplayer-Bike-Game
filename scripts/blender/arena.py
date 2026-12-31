# Two sports grounds: Dasharath Rangasala at Tripureshwor and Tribhuvan University's cricket ground at Kirtipur.
#
# Measured: the track, the pitch, the horseshoe of terraces, the main stand and the cricket field from
# OpenStreetMap (places.json); the terraces' greatest height, 13 m, is on the map too.
# From photos (CREDITS.md): the red track, coloured seats, the main stand's brown roof and raking beams
# over Kanti Path, the pale steel canopy over a straight stand, the gate with the stadium's name; the
# cricket ground's rings of yellow and red seats, black sight screens, grey pavilion and grassy bank.
# ESTIMATED: rows, which side the canopy stands on (opposite the main stand), the gate's place, the
# floodlights' places and heights, the cricket stands' extent. Levels are set flat in pads.json.
import math
import campus
from campus import Block, board, brickwork, compound, gateway, mouth, off_road, painted, panes, porch, standing
from common import Build, chance, clearance, inside
from facade import GLASS, Site, Wall, flag, lawn, tree
from ground import apron, area, bench, grown, flat, fence, lamp, mast, middle, mix, near_line, outline_of, posts, rail, terrace, trees_in, turn
from temples import beam

RUST, PINKISH, CLAY = '#7a3a2a', '#c99a86', '#8f3c2c'
SEATS = ('#e8bf2e', '#1f9a62', '#2a62b0', '#d9566a')
FIELD = -21.8


def walk(line, n, closed=False):
    """n + 1 points at even steps along a line."""
    line = list(line) + ([line[0]] if closed else [])
    ls = [0.0]
    for a, c in zip(line, line[1:]):
        ls.append(ls[-1] + math.dist(a, c))
    out, i = [], 0
    for k in range(n + 1):
        t = ls[-1] * k / n
        while i < len(line) - 2 and ls[i + 1] < t:
            i += 1
        l = ls[i + 1] - ls[i] or 1
        out.append(mix(line[i], line[i + 1], (t - ls[i]) / l))
    return out


def horseshoe(segments, n):
    """The terraces' two edges, matched, and drawn in where the game's road runs wider than the real one."""
    ring, track = outline_of('stadium', 654424035), outline_of('stadium', 8895748)
    close = [near_line(p, track) < 2.2 for p in ring]
    k = next(i for i in range(len(ring)) if close[i] and not close[i - 1])
    ring, close = ring[k:] + ring[:k], close[k:] + close[:k]
    cut = close.index(False)
    inner, outer = walk(ring[:cut], n), walk(ring[cut:][::-1], n)
    out = []
    for a, d in zip(inner, outer):
        # The outer edge as seen square across from the inner one.
        l = math.dist(a, d)
        while l > 7 and clearance(mix(a, d, l / math.dist(a, d)), segments) < 1.3:
            l -= 0.25
        out.append((a, mix(a, d, l / math.dist(a, d)), FIELD))
    return out


# The measures of every 400 m track (World Athletics): straights of 84.39 m, an inner edge of 36.5 m
# radius, lanes 1.22 m wide. The oval fits inside the mapped outline with 5 m to spare all round.
STRAIGHT, RADIUS, LANE, MIDST = 84.39 / 2, 36.5, 1.22, (0.65, -1.35)


def oval(r, n):
    """Round the track at one distance from its bends' middles: the far bend, then the near one."""
    bend = lambda s: [(s * (STRAIGHT + r * math.sin(a)), s * -r * math.cos(a)) for a in [k * math.pi / n for k in range(n + 1)]]
    return [(MIDST[0] + u, MIDST[1] + v) for u, v in bend(1) + bend(-1)]


DIGITS = {1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg'}


def running_track(b, at, e, n, y, detail):
    """The lawn inside, the lanes' lines, the finish, the staggered starts and the lanes' numbers."""
    def lay(mat, pts, h, tone):
        q = [at(*p) for p in pts]
        flat(b, mat, q if turn(q) < 0 else q[::-1], h, tone)
    arcs = (40, 20, 10)[detail]
    lay('lawn', oval(RADIUS - 0.35, arcs), y + 0.1, '#f2f2e6')
    if detail == 2:
        return
    white = '#f1ebe2'
    for k in range(9):
        r, t = RADIUS + k * LANE, 0.16 if k in (0, 8) else 0.09
        a, c = oval(r - t / 2, arcs), oval(r + t / 2, arcs)
        for i in range(len(a)):
            j = (i + 1) % len(a)
            lay('marking', [a[i], a[j], c[j], c[i]], y + 0.1, white)
    # Runners go anticlockwise seen from above, and finish at the end of the straight before the great stand.
    d = 1 if e[0] * n[1] - e[1] * n[0] > 0 else -1
    end = MIDST[0] + d * STRAIGHT
    side = lambda r: MIDST[1] + r
    out = RADIUS + 8 * LANE
    across = lambda u, t: lay('marking', [(u, side(RADIUS)), (u + t, side(RADIUS)), (u + t, side(out)), (u, side(out))], y + 0.105, white)
    across(end, 0.16)
    # A hundred metres back the lanes run straight on past the bend, to the sprinters' start.
    start = end - d * 100
    across(start, 0.12)
    for k in range(9):
        v = side(RADIUS + k * LANE)
        lay('marking', [(MIDST[0] - d * STRAIGHT, v - 0.045), (start - d * 1.5, v - 0.045), (start - d * 1.5, v + 0.045), (MIDST[0] - d * STRAIGHT, v + 0.045)], y + 0.103, white)
    for k in range(8):
        # Each outer lane starts further round the bend by what it is longer.
        r0, r1 = RADIUS + k * LANE + 0.05, RADIUS + (k + 1) * LANE - 0.05
        a = math.tau * k * LANE / (RADIUS + k * LANE + 0.3)
        spot = lambda r, w: (end + d * r * math.sin(w), MIDST[1] + r * math.cos(w))
        w = 0.1 / r0
        lay('marking', [spot(r0, a), spot(r1, a), spot(r1, a + w), spot(r0, a + w)], y + 0.106, white)
        if detail:
            continue
        # Its number, read by a runner coming up behind it: before the finish and at the sprint start.
        for base in (end - d * 3.4, start + d * 1.0):
            mid = (r0 + r1) / 2
            # u runs up the figure, v across it.
            box = {'a': (1.5, 1.62, -0.28, 0.28), 'g': (0.75, 0.87, -0.28, 0.28), 'd': (0, 0.12, -0.28, 0.28), 'f': (0.81, 1.62, -0.28, -0.17), 'e': (0, 0.81, -0.28, -0.17), 'b': (0.81, 1.62, 0.17, 0.28), 'c': (0, 0.81, 0.17, 0.28)}
            for s in DIGITS[k + 1]:
                u0, u1, v0, v1 = box[s]
                lay('marking', [(base + d * u0, side(mid + v0)), (base + d * u1, side(mid + v0)), (base + d * u1, side(mid + v1)), (base + d * u0, side(mid + v1))], y + 0.106, white)


def stadium(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4940, -553), 0.0, detail)
    segments = world.near((-5040, -680, -4840, -430), 20)
    s.segments = segments
    track, pitch = outline_of('stadium', 8895748), outline_of('stadium', 172474075)
    y = FIELD
    # ---- the track: brick red to the mapped edge, and on it a true 400 m oval of eight lanes ----
    flat(b, 'render', track if turn(track) < 0 else track[::-1], y + 0.05, CLAY)
    # ---- the field inside: mown in stripes, with the lines of a football pitch ----
    e = ((pitch[1][0] - pitch[0][0]) / math.dist(*pitch[:2]), (pitch[1][1] - pitch[0][1]) / math.dist(*pitch[:2]))
    long, wide = math.dist(pitch[0], pitch[1]), math.dist(pitch[1], pitch[2])
    m = middle(pitch)
    n = ((pitch[2][0] - pitch[1][0]) / wide, (pitch[2][1] - pitch[1][1]) / wide)
    at = lambda u, v: (m[0] + e[0] * u + n[0] * v, m[1] + e[1] * u + n[1] * v)
    running_track(b, at, e, n, y, detail)
    L, W = 50.0, 32.5
    stripes = 14 if detail < 2 else 1
    for k in range(stripes):
        u0, u1 = -L - 1 + (2 * L + 2) * k / stripes, -L - 1 + (2 * L + 2) * (k + 1) / stripes
        flat(b, 'lawn', [at(u0, -W - 1), at(u1, -W - 1), at(u1, W + 1), at(u0, W + 1)], y + 0.15, '#ffffff' if k % 2 else '#cfe0b4')
    line = lambda p, q, t=0.12: flat(b, 'marking', [at(p[0], p[1]), at(q[0], q[1]), at(q[0] + (t if p[0] == q[0] else 0), q[1] + (t if p[1] == q[1] else 0)), at(p[0] + (t if p[0] == q[0] else 0), p[1] + (t if p[1] == q[1] else 0))], y + 0.2, '#f4f4ee')
    for p, q in (((-L, -W), (L, -W)), ((-L, W), (L, W)), ((-L, -W), (-L, W)), ((L, -W), (L, W)), ((0, -W), (0, W))):
        line(p, q)
    for sg in (-1, 1):
        for d, h in ((16.5, 20.1), (5.5, 9.1)):
            x = sg * (L - d)
            line((x, -h), (x, h))
            line((min(x, sg * L), -h), (max(x, sg * L), -h))
            line((min(x, sg * L), h), (max(x, sg * L), h))
        # The goals.
        for v in (-3.66, 3.66):
            p, q = at(sg * L, v), at(sg * (L + 1.8), v)
            b.box('paint', (p[0], y + 1.22, p[1]), (0.12, 2.44, 0.12), '#ffffff')
            if detail < 2:
                beam(b, 'paint', (p[0], y + 2.44, p[1]), (q[0], y + 0.1, q[1]), 0.06, '#f2f2ee')
        p, q = at(sg * L, -3.66), at(sg * L, 3.66)
        beam(b, 'paint', (p[0], y + 2.44, p[1]), (q[0], y + 2.44, q[1]), 0.12, '#ffffff')
        if detail == 0:
            for k in range(1, 15):
                a = at(sg * L, -3.66 + k * 0.488)
                d = at(sg * (L + 1.8), -3.66 + k * 0.488)
                beam(b, 'paint', (a[0], y + 2.4, a[1]), (d[0], y + 0.05, d[1]), 0.02, '#e8e8e2', sides=(0, 2))
            for k in range(1, 5):
                f = k / 5
                a, d = at(sg * (L + 1.8 * f), -3.66), at(sg * (L + 1.8 * f), 3.66)
                beam(b, 'paint', (a[0], y + 2.44 * (1 - f), a[1]), (d[0], y + 2.44 * (1 - f), d[1]), 0.02, '#e8e8e2', sides=(0, 2))
    if detail < 2:
        for r, u in ((9.15, 0),):
            k = 40
            for i in range(k):
                a0, a1 = i * math.tau / k, (i + 1) * math.tau / k
                flat(b, 'marking', [at(u + r * math.cos(a0), r * math.sin(a0)), at(u + r * math.cos(a1), r * math.sin(a1)), at(u + (r - 0.12) * math.cos(a1), (r - 0.12) * math.sin(a1)), at(u + (r - 0.12) * math.cos(a0), (r - 0.12) * math.sin(a0))], y + 0.2, '#f4f4ee')
        # Boards along the touchline towards the camera, the players' shelters, a sand pit.
        adverts = ('#c8202a', '#1d4fa0', '#f0f0ea', '#e8a51e', '#1f8a55')
        for k in range(24):
            u = -L + 2 + k * 4.05
            a, d = at(u, -W - 2.6), at(u + 3.9, -W - 2.6)
            fence(b, a, d, y + 0.1, y + 1.0, adverts[k % 5], 'paint')
            if detail == 0:
                l = Wall(b, a, d, y + 0.1)
                l.quad('paint', 0.5, l.length - 0.5, 0.3, 0.6, 0.04, '#ffffff' if k % 5 != 2 else '#c8202a')
        for u in (-9, 9):
            p = at(u, W + 1.45)
            yaw = math.atan2(-e[1], e[0])
            b.box('clear', (p[0], y + 1.1, p[1]), (5.2, 2.0, 1.2), '#cfe6ea', yaw)
            b.box('paint', (p[0], y + 2.15, p[1]), (5.4, 0.12, 1.4), '#1d4fa0', yaw)
        flat(b, 'render', [at(L + 16, -9), at(L + 19, -9), at(L + 19, 0), at(L + 16, 0)], y + 0.14, '#d8c08c')
    # ---- the horseshoe of terraces ----
    N = (84, 42, 28)[detail]
    stations = horseshoe(segments, N)
    rows = 13
    top = terrace(b, solid, stations, detail, rows, SEATS, 1.7, 0.41, '#d9eee6', '#dccbb8', aisle=(7, 7, 7)[detail] if detail == 0 else 3, ground=ground, every=1.5)
    # Painted boards along the wall below the seats, piers and gates outside.
    span = lambda i: (stations[i][0], stations[i + 1][0], stations[i][1], stations[i + 1][1])
    from campus import SIGNS
    for i in range(len(stations) - 1):
        a, d, o, q = span(i)
        out = Wall(b, q, o, 0) if ((o[0] - a[0]) * -(o[1] - q[1]) + (o[1] - a[1]) * (o[0] - q[0])) > 0 else Wall(b, o, q, 0)
        # The side that looks away from the field.
        mid = mix(o, q, 0.5)
        if (mid[0] - a[0]) * out.n[0] + (mid[1] - a[1]) * out.n[1] < 0:
            out = Wall(b, q, o, 0) if out.a == o else Wall(b, o, q, 0)
        g = min(ground(*o), ground(*q))
        out.quad('render', 0, out.length, y + top + 0.2, y + top + 1.0, 0.03, RUST)
        if detail < 2 and i % (3 if detail == 0 else 2) == 0:
            out.slab('render', 0, 0.45, g - 0.5, y + top + 1.0, 0.35, RUST)
        if detail == 0 and i % 14 == 9:
            w = Wall(b, out.a, (out.a[0] + out.e[0] * out.length, out.a[1] + out.e[1] * out.length), ground(*mid))
            w.slab('paint', 0.5, out.length - 0.5, 0, 2.7, 0.12, '#2d5f8c')
            for k in range(6):
                w.slab('metal', 0.6 + k * (out.length - 1.3) / 5, 0.68 + k * (out.length - 1.3) / 5, 0.1, 2.6, 0.17, '#24303a')
            board(w, out.length / 2, 2.85, min(3.6, out.length - 0.3), 0.7, 0.14, '#f1ece0', [(f'gate{i // 14 % 4 + 1}', 0.42, '#7a2418')], detail)
        if detail < 2:
            inn = Wall(b, a, d, y)
            m2 = mix(a, d, 0.5)
            if (mid[0] - m2[0]) * inn.n[0] + (mid[1] - m2[1]) * inn.n[1] > 0:
                inn = Wall(b, d, a, y)
            inn.quad('paint', 0.05, inn.length - 0.05, 0.25, 1.15, 0.04, ('#1f8a78', '#e8e6dc', '#1d4fa0', '#c8202a', '#e8a51e')[i % 5])
    rail(b, solid, [mix(a, d, 0.01) for a, d, _ in stations], lambda x, z: y + 1.7, detail, 0.9, '#e9e6de', step=2.4, hard=False)
    # ---- the pale canopy over the straight side facing the main stand ----
    first = min(range(len(stations)), key=lambda i: math.dist(stations[i][0], (-4899, -595)))
    last = min(range(len(stations)), key=lambda i: math.dist(stations[i][0], (-4881, -532)))
    lo, hi = sorted((first, last))
    canopy = stations[lo:hi + 1]
    for i in range(len(canopy) - 1):
        (a, d, _), (c1, e1, _) = canopy[i], canopy[i + 1]
        back0, back1, tip0, tip1 = mix(a, d, 1.0), mix(c1, e1, 1.0), mix(a, d, 0.2), mix(c1, e1, 0.2)
        hb, ht = y + 12.4, y + 14.4
        q = [(*back0, hb), (*back1, hb), (*tip1, ht), (*tip0, ht)]
        f = [(p[0], p[2], p[1]) for p in q]
        up = turn([p[:2] for p in q]) < 0
        b.face('metal', f if up else f[::-1], '#dfe3e4')
        b.face('metal', [(p[0], p[1] - 0.12, p[2]) for p in (f[::-1] if up else f)], '#c2c8cb')
        edge = Wall(b, tip1, tip0, ht - 0.35)
        for w in (edge, Wall(b, tip0, tip1, ht - 0.35)):
            w.quad('paint', 0, w.length, 0, 0.4, 0.05, '#2a62b0')
        if i % (3 if detail == 0 else 2) == 0:
            foot, mid = mix(a, d, 0.93), mix(a, d, 0.56)
            b.tube('metal', (foot[0], y + top - 0.4, foot[1]), 0.17, 0.15, hb - y - top + 0.4, (8, 6, 4)[detail], '#e4e8ea')
            if detail < 2:
                beam(b, 'metal', (foot[0], y + top + 1.8, foot[1]), (mid[0], y + 13.2, mid[1]), 0.16, '#2a62b0')
                beam(b, 'metal', (back0[0], hb - 0.7, back0[1]), (tip0[0], ht - 0.3, tip0[1]), 0.12, '#dfe3e4')
                for k in range(6):
                    p, r = mix(back0, tip0, k / 6), mix(back0, tip0, (k + 0.5) / 6)
                    beam(b, 'metal', (p[0], hb - 0.7 + (ht - hb + 0.4) * k / 6, p[1]), (r[0], hb + (ht - hb) * (k + 0.5) / 6 - 0.1, r[1]), 0.05, '#dfe3e4')
    # ---- the main stand over Kanti Path ----
    main_stand(b, solid, ground, segments, detail)
    # ---- floodlights at the four corners, the scoreboard at the north end ----
    for x, z in ((-5009, -636), (-4887, -650), (-4853, -497), (-4968, -442)):
        p = (x, z)
        for _ in range(60):
            if clearance(p, segments) > 2.4:
                break
            p = mix(p, (-5030 if x < -4900 else -4870, z), 0.05)
        mast(b, solid, *(p[0], ground(*p), p[1]), 34, math.atan2(-4940 - p[0], -553 - p[1]), detail)
    i = min(range(len(stations)), key=lambda i: abs(stations[i][1][0] + 4960) + abs(stations[i][1][1] + 661))
    p = mix(stations[i][0], stations[i][1], 0.97)
    face = math.atan2(-4940 - p[0], -553 - p[1])
    k = (math.cos(face), math.sin(face))
    w = Wall(b, (p[0] - k[0] * 6.5, p[1] + k[1] * 6.5), (p[0] + k[0] * 6.5, p[1] - k[1] * 6.5), y + top + 1.6)
    w.slab('paint', 0, 13, 0, 6.2, 0.2, '#1c2226', -0.4)
    r = Wall(b, w.at(13, 0, -0.4)[::2], w.at(0, 0, -0.4)[::2], y + top + 1.6)
    r.quad('metal', 0, 13, 0, 6.2, 0.01, '#8f959a')
    for u in (1.2, 11.8):
        w.slab('metal', u - 0.15, u + 0.15, -3.2, 0, 0.0, '#8f959a', -0.3)
    if detail < 2:
        w.write('rangasalaEn', 6.5, 4.9, 0.62, 0.24, '#f3d34a')
        w.write('nepalTeam', 3.4, 3.1, 0.7, 0.24, '#ffffff')
        w.write('visitors', 9.4, 3.1, 0.62, 0.24, '#ffffff')
        for u in (3.4, 9.4):
            w.slab('lamp', u - 0.8, u + 0.8, 0.8, 2.4, 0.24, '#ff9a3c', 0.2)
    # ---- walls, the gate at the south-west corner and trees ----
    yard = outline_of('stadium', 16232252)
    gx, gz, ex, ez, wide = GATE
    arch(b, solid, ground, detail)
    apron(b, GATE, ground, segments, (-0.9, 0.43), detail)
    stands = [stations[k][1] for k in range(len(stations))] + [stations[k][0] for k in range(len(stations) - 1, -1, -1)]
    runs = compound(s, grown(yard, 1.5), segments, [(gx, gz, wide / 2 + 2.6), (-5005, -640, 4)], [stands, outline_of('stadium', 654424034)], detail, 2.3, 'render', PINKISH, '#efe6d6', rail='#3d4448', limit=lambda p: p[0] < -4950 and near_line(p, stands) > 0.5)
    painted(s, runs, (-5011, -600), 'rangasalaEn', 0.7, RUST, detail, back='#efe6d6')
    # The way round between stand and track, laid with pale concrete.
    for a in range(-5016, -4950, 3 if detail == 0 else 6):
        for h in range(-660, -444, 3 if detail == 0 else 6):
            d = 3 if detail == 0 else 6
            q = [(a, h), (a + d, h), (a + d, h + d), (a, h + d)]
            if detail < 2 and all(inside(p, grown(yard, 1.0)) and not inside(p, track) and clearance(p, segments) > 0.4 for p in q):
                flat(b, 'concrete', q, lambda x, z: ground(x, z) + 0.05, '#cfcabf')
    return b


def main_stand(b, solid, ground, segments, detail):
    """The old covered stand: seats under a heavy brown roof, its steps carried out over the pavement."""
    y = FIELD
    ring = off_road(outline_of('stadium', 654424034), segments, 1.2)
    a = min(ring, key=lambda p: math.dist(p, (-4977.8, -498.3)))
    c = min(ring, key=lambda p: math.dist(p, (-5000.7, -580.1)))
    w = Wall(b, a, c, y)
    L, D = w.length, 17.2
    rows, front, rise = 17, 1.8, 0.47
    run = 13.6 / rows
    solid_w = Wall(solid, a, c, y)
    w.quad('render', 0, L, -0.5, front, 0, '#e6ded0')
    w.slab('render', 0, L, front, front + 0.14, 0.06, RUST, -0.2)
    ids = 11
    for r in range(rows if detail < 2 else 1):
        step = 1 if detail < 2 else rows
        o0, o1, h = -r * run, -(r + step) * run, front + (r + step) * rise
        w.quad('render', 0, L, h - rise * step, h, o0, '#cfc9bb') if detail < 2 else None
        b.face('render', [w.at(0, h if detail < 2 else front, o0), w.at(L, h if detail < 2 else front, o0), w.at(L, h, o1), w.at(0, h, o1)], '#bdb8ac')
        for k in range(ids):
            u0, u1 = L * k / ids + 0.9, L * (k + 1) / ids - 0.1
            tone = '#c8202a' if k == ids // 2 else SEATS[k % 4]
            if detail == 1:
                w.quad('paint', u0, u1, h + 0.1, h + 0.7, o0 - run * 0.7, tone)
            elif detail == 2:
                b.face('paint', [w.at(u0, front + 0.1, 0), w.at(u1, front + 0.1, 0), w.at(u1, h + 0.1, o1), w.at(u0, h + 0.1, o1)], tone)
            else:
                n = int((u1 - u0) / 0.95)
                from ground import seat
                for j in range(n):
                    p = w.at(u0 + (j + 0.5) * (u1 - u0) / n, h, o0 - run * 0.55)
                    seat(b, *p, w.yaw, tone, (u1 - u0) / n)
    top = front + rows * rise
    back = -13.6
    # Behind the last row: a wall with a line of openings, press rooms in the middle.
    w.quad('render', 0, L, top, top + 1.0, back, '#d8cfc0')
    w.slab('paint', L / 2 - 14, L / 2 + 14, top + 0.2, top + 3.0, back, '#e8e2d4', back - 2.6)
    if detail < 2:
        for k in range(9):
            u = L / 2 - 12.5 + k * 3.1
            w.quad('glass', u - 1.2, u + 1.2, top + 1.0, top + 2.5, back + 0.04, GLASS)
    # The street side: a set-back wall, raking beams and the stepped underside out over the pavement.
    s = Wall(b, w.at(L, 0, -9.6)[::2], w.at(0, 0, -9.6)[::2], y)
    low = min(ground(*s.at(u, 0, 0)[::2]) for u in (0, L / 2, L)) - y - 0.5
    under = front + rows * rise * 9.6 / 13.6
    s.quad('render', 0, L, low, under, 0, '#cdb9a4')
    beams = 17
    for k in range(beams if detail < 2 else 9):
        u = L * (k + 0.5) / (beams if detail < 2 else 9)
        f = [s.at(u, under - 1.1, 0), s.at(u, top - 0.2, D - 9.6), s.at(u, top + 0.7, D - 9.6), s.at(u, under + 0.1, 0)]
        t = lambda p, q: (p[0] + s.e[0] * q, p[1], p[2] + s.e[1] * q)
        b.face('render', [t(p, 0.22) for p in f][::-1], RUST)
        b.face('render', [t(p, -0.22) for p in f], RUST)
        b.face('render', [t(f[0], 0.22), t(f[1], 0.22), t(f[1], -0.22), t(f[0], -0.22)], RUST)
        b.face('render', [t(f[1], 0.22), t(f[2], 0.22), t(f[2], -0.22), t(f[1], -0.22)], RUST)
        s.slab('render', u - 0.3, u + 0.3, low, under, 0.3, RUST)
    m = 8 if detail == 0 else 3
    for k in range(m):
        f0, f1 = k / m, (k + 1) / m
        h0, h1 = under + (top - under) * f0, under + (top - under) * f1
        o0, o1 = (D - 9.6) * f0, (D - 9.6) * f1
        b.face('render', [s.at(0, h1, o0), s.at(0, h1, o1), s.at(L, h1, o1), s.at(L, h1, o0)][::-1], '#e2d3bd')
        s.quad('render', 0, L, h0, h1, o0, '#d3bfa6')
    s.slab('render', -0.3, L + 0.3, top, top + 1.3, D - 9.6 + 0.25, RUST, D - 9.6 - 0.4)
    if detail < 2:
        # Painted hoardings under the beams, windows and doors to the rooms below.
        for k in range(beams - 1):
            u0, u1 = L * (k + 0.5) / beams + 0.5, L * (k + 1.5) / beams - 0.5
            g = ground(*s.at((u0 + u1) / 2, 0, 0.5)[::2]) - y
            if k % 4 == 3:
                s.slab('paint', u0 + 0.8, u1 - 0.8, g, g + 2.6, 0.1, '#2d5f8c')
                board(s, (u0 + u1) / 2, g + 2.7, u1 - u0 - 0.6, 0.6, 0.12, '#f1ece0', [('gate' + str(k // 4 + 1), 0.4, '#7a2418')], detail)
            else:
                s.slab('metal', u0, u1, g + 0.9, g + 2.7, 0.1, '#cdd2d4')
                s.quad('glass', u0 + 0.1, u1 - 0.1, g + 1.0, g + 2.6, 0.12, GLASS)
        board(s, L / 2, top - 0.05, 17, 1.4, D - 9.6 + 0.4, '#f1ece0', [('rangasala', 0.62, '#7a2418'), ('rangasalaEn', 0.44, '#7a2418')], detail)
    # The roof: a deep brown slab on slanting ribs, tipped up to the field.
    hb, hf = 13.4, 14.9
    ends = [w.at(-0.8, 0, -D - 0.6), w.at(L + 0.8, 0, -D - 0.6), w.at(L + 0.8, 0, -1.2), w.at(-0.8, 0, -1.2)]
    lift = [hb, hb, hf, hf]
    upper = [(p[0], y + h, p[2]) for p, h in zip(ends, lift)]
    lower = [(p[0], y + h - 0.45, p[2]) for p, h in zip(ends, lift)]
    b.face('render', upper, '#8a5a48') if turn([(p[0], p[2]) for p in upper]) < 0 else b.face('render', upper[::-1], '#8a5a48')
    b.face('render', lower[::-1], '#6b4234') if turn([(p[0], p[2]) for p in upper]) < 0 else b.face('render', lower, '#6b4234')
    for o, h in ((-1.2, hf), (-D - 0.6, hb)):
        for v in (Wall(b, w.at(-0.8, 0, o)[::2], w.at(L + 0.8, 0, o)[::2], y), Wall(b, w.at(L + 0.8, 0, o)[::2], w.at(-0.8, 0, o)[::2], y)):
            v.quad('render', 0, v.length, h - 1.0, h + 0.25, 0.05, RUST)
    for u in (-0.8, L + 0.8):
        p, q = w.at(u, 0, -D - 0.6), w.at(u, 0, -1.2)
        for r, t in ((p, q), (q, p)):
            v = Wall(b, r[::2], t[::2], y)
            ha, hc = (hb, hf) if r is p else (hf, hb)
            b.face('render', [v.at(0, ha - 1.0, 0.03), v.at(v.length, hc - 1.0, 0.03), v.at(v.length, hc + 0.25, 0.03), v.at(0, ha + 0.25, 0.03)], RUST)
    for k in range(10):
        u = L * (k + 0.5) / 10
        x, _, z = w.at(u, 0, back + 0.9)
        b.box('render', (x, y + (top + hb) / 2 - 0.4, z), (0.55, hb - top + 0.9, 0.7), RUST, w.yaw)
        if detail < 2:
            p, q = w.at(u, hb - 0.8, -D), w.at(u, hf - 0.8, -1.6)
            beam(b, 'render', p, q, 0.42, '#6b4234')
    if detail < 2:
        for k in range(5):
            x, h, z = w.at(L * (k + 1) / 6, hf + 0.2, -1.6)
            for t in (-1.6, 1.6):
                beam(b, 'metal', (x + w.e[0] * t, h - 0.3, z + w.e[1] * t), (x + w.e[0] * t, h + 1.7, z + w.e[1] * t), 0.07, '#9aa0a4')
            beam(b, 'metal', (x - w.e[0] * 1.6, h + 1.7, z - w.e[1] * 1.6), (x + w.e[0] * 1.6, h + 1.7, z + w.e[1] * 1.6), 0.07, '#9aa0a4')
        board(w, L / 2, hf - 0.95, 15, 1.1, -1.0, '#7a2418', [('rangasala', 0.7, '#f3d34a')], detail)
    # The two ends: cream walls that climb with the seats.
    for u, sg in ((0.0, -1), (L, 1)):
        prof = [(0.0, front + 0.9), (back, top + 1.2), (-D, top + 1.2), (-9.6, under - 0.2), (-9.6, low), (0.0, low)]
        pts = [w.at(u + sg * 0.02, h, o) for o, h in prof]
        b.face('render', pts, '#e2d3bd')
        b.face('render', [w.at(u - sg * 0.2, h, o) for o, h in prof][::-1], '#e2d3bd')
        beam(b, 'render', w.at(u, front + 1.0, 0.1), w.at(u, top + 1.3, back), 0.4, RUST)
    # The guests' box: a red cloth over the middle.
    if detail < 2:
        for u in (-5, 5):
            for o in (-4.4, -8.6):
                p = w.at(L / 2 + u, front - o * rise / run, o)
                b.box('metal', (p[0], p[1] + 1.3, p[2]), (0.09, 2.6, 0.09), '#e9e6de', w.yaw)
        q = [w.at(L / 2 - 5.4, front + 8.8 * rise / run + 2.0, -8.8), w.at(L / 2 + 5.4, front + 8.8 * rise / run + 2.0, -8.8), w.at(L / 2 + 5.4, front + 4.2 * rise / run + 3.1, -4.0), w.at(L / 2 - 5.4, front + 4.2 * rise / run + 3.1, -4.0)]
        b.face('cloth', q, '#b3202a')
    if detail == 0:
        for f in ([solid_w.at(0, front, 0), solid_w.at(L, front, 0), solid_w.at(L, top, back), solid_w.at(0, top, back)],):
            solid.face('collision', f)
            solid.face('collision', f[::-1])
        solid_w.quad('collision', 0, L, -0.5, front, 0, '#ffffff')
        v = Wall(solid, w.at(L, 0, -9.6)[::2], w.at(0, 0, -9.6)[::2], y)
        v.quad('collision', 0, L, low, under, 0.3, '#ffffff')
        solid_w.quad('collision', 0, L, top, top + 3, back, '#ffffff')
        for u in (0, L):
            Wall(solid, w.at(u, 0, 0)[::2], w.at(u, 0, -9.6)[::2], y).quad('collision', 0, 9.6, low, front + 1, 0, '#ffffff')


# x, z, the way it runs, how wide the way is: in the gap at the south-west, by Tripureshwor's crossing (estimated).
GATE = (-4983.5, -478.5, -0.43, -0.9, 8.0)


def arch(b, solid, ground, detail):
    """The stadium's own gate: leaning brown piers carry a heavy slab with its name."""
    x, z, ex, ez, wide = GATE
    y, yaw = ground(x, z), math.atan2(-ez, ex)
    n = (-ez, ex)
    at = lambda u, h, v: (x + ex * u + n[0] * v, y + h, z + ez * u + n[1] * v)
    for sg in (-1, 1):
        # Each pier: two stone blocks, one leaning out like a buttress.
        b.box('render', at(sg * (wide / 2 + 0.9), 1.8, 0), (1.5, 4.4, 2.0), RUST, yaw, skip=('bottom',))
        b.box('render', at(sg * (wide / 2 + 0.9), 4.15, 0), (2.1, 0.5, 2.6), '#5c2a1e', yaw)
        for v in (-0.75, 0.75):
            beam(b, 'render', at(sg * (wide / 2 + 3.4), -0.3, v), at(sg * (wide / 2 - 1.2), 6.9, v), 0.8, '#8a4432')
            beam(b, 'render', at(sg * (wide / 2 + 0.4), 4.2, v), at(sg * (wide / 2 + 2.6), 7.0, v), 0.6, '#8a4432')
        if detail < 2:
            for h in (0.8, 1.9, 3.0):
                b.box('render', at(sg * (wide / 2 + 0.9), h, 0), (1.6, 0.1, 2.1), '#5c2a1e', yaw)
        if detail == 0:
            solid.box('collision', at(sg * (wide / 2 + 1.2), 1.8, 0), (2.4, 4.6, 2.0), yaw=yaw)
            for k in range(14):
                b.box('metal', at(sg * (wide / 2 + 0.1), 1.4, -0.9 - k * 0.27), (0.05, 2.7, 0.05), '#2b3135', yaw)
            for h in (0.3, 1.5, 2.6):
                b.box('metal', at(sg * (wide / 2 + 0.1), h, -2.7), (0.06, 0.07, 3.7), '#2b3135', yaw)
    # The slab: tipped forward, dark underneath, ribs across it.
    q = [at(-wide / 2 - 2.6, 6.6, 2.2), at(wide / 2 + 2.6, 6.6, 2.2), at(wide / 2 + 2.6, 7.9, -2.0), at(-wide / 2 - 2.6, 7.9, -2.0)]
    b.face('render', q, '#6b3a2c')
    b.face('render', [(p[0], p[1] - 0.7, p[2]) for p in q][::-1], '#3d2018')
    f, r = Wall(b, q[0][::2], q[1][::2], y), Wall(b, q[2][::2], q[3][::2], y)
    f.quad('render', 0, f.length, 5.7, 6.75, 0, RUST)
    r.quad('render', 0, r.length, 7.0, 8.05, 0, RUST)
    for v in (Wall(b, q[1][::2], q[2][::2], y), Wall(b, q[3][::2], q[0][::2], y)):
        ha, hc = (6.6, 7.9) if v.a == q[1][::2] else (7.9, 6.6)
        b.face('render', [v.at(0, ha - 0.75, 0), v.at(v.length, hc - 0.75, 0), v.at(v.length, hc, 0), v.at(0, ha, 0)], RUST)
    if detail < 2:
        f.write('rangasala', f.length / 2, 5.95, 0.62, 0.05, '#f3e3c4')
        r.write('rangasalaEn', r.length / 2, 7.3, 0.5, 0.05, '#f3e3c4')


# ---------------------------------------------------------------- Tribhuvan University cricket ground, Kirtipur
CRICKET, OVAL = -10.3, (-7364.0, 1338.0)
CRICKET_GATE = (-7341.4, 1210.5, 0.83, -0.56, 6.0)


def cricket(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, OVAL, 0.0, detail)
    yard, field = outline_of('cricket', 200250964), outline_of('cricket', 200250965)
    segments = world.near((-7490, 1160, -7190, 1460), 20)
    s.segments = segments
    y, (cx, cz) = CRICKET, middle(field)
    R = 69.5
    at = lambda r, a: (cx + r * math.cos(a), cz + r * math.sin(a))
    n = (72, 40, 24)[detail]
    # ---- the field: a mown oval, the boundary rope, the square with its strips ----
    flat(b, 'lawn', [at(R + 4.0, k * math.tau / n) for k in range(n)], y + 0.05, '#e4ecd0')
    cell = (6.0, 12.0, 0)[detail]
    if cell:
        for i in range(-12, 12):
            for j in range(-12, 12):
                q = [(cx + (i + u) * cell, cz + (j + v) * cell) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
                if (i + j) % 2 and all(math.dist(p, (cx, cz)) < R - 2 for p in q):
                    flat(b, 'lawn', q, y + 0.1, '#c6dba6')
    turned = math.radians(62)
    E1, F1 = (math.cos(turned), math.sin(turned)), (-math.sin(turned), math.cos(turned))
    sq = lambda u, v: (cx + E1[0] * u + F1[0] * v, cz + E1[1] * u + F1[1] * v)
    flat(b, 'marking', [sq(-14, -14), sq(14, -14), sq(14, 14), sq(-14, 14)], y + 0.15, '#b9ad76')
    for k in range(7 if detail < 2 else 1):
        v = (k - 3) * 3.6 if detail < 2 else 0
        flat(b, 'marking', [sq(-11, v - 1.5), sq(11, v - 1.5), sq(11, v + 1.5), sq(-11, v + 1.5)], y + 0.2, '#d9c794' if k == 3 or detail == 2 else '#c7b67e')
    if detail < 2:
        for sg in (-1, 1):
            for du in (0, 1.22):
                u = sg * (10.06 - du)
                flat(b, 'marking', [sq(u - 0.04, -1.8), sq(u + 0.04, -1.8), sq(u + 0.04, 1.8), sq(u - 0.04, 1.8)], y + 0.25, '#ffffff')
            for v in (-0.11, 0, 0.11):
                p = sq(sg * 10.06, v)
                b.tube('paint', (p[0], y + 0.2, p[1]), 0.025, 0.025, 0.72, 6, '#f0c23a')
        for k in range(n):
            a0, a1 = k * math.tau / n, (k + 1) * math.tau / n
            beam(b, 'paint', (*at(R, a0)[:1], y + 0.14, at(R, a0)[1]), (*at(R, a1)[:1], y + 0.14, at(R, a1)[1]), 0.16, '#f4f4f0')
            if k % 2 == 0:
                # Advertising cushions behind the rope: the game's own colours, no real names.
                p, q = at(R + 1.4, a0 + 0.01), at(R + 1.4, a1 - 0.01)
                fence(b, p, q, y + 0.1, y + 0.85, ('#c8202a', '#1d4fa0', '#f0f0ea', '#e8a51e', '#1f8a55')[k // 2 % 5], 'paint')
    # The green mesh fence round it all, open at the pavilion.
    PAV = math.atan2(1268 - cz, -7404 - cx)
    turnto = lambda a: (a + math.pi) % math.tau - math.pi
    ring = [at(R + 3.4, PAV + 0.16 + k * (math.tau - 0.32) / 96) for k in range(97)]
    rail(b, solid, ring, lambda x, z: y, detail, 1.3, '#3f7a4c', 0.35, step=3.0)
    # ---- the stands: seats in yellow, red and white from the north-east round to the south-west ----
    blocks = ((-0.95, -0.42), (-0.36, 0.26), (0.32, 0.92), (0.98, 1.55), (1.61, 2.2))
    trodden = [outline_of('cricket', k) for k in (598712389, 1164099151, 1164099150, 1164099149, 1164099148, 780488424, 954501494)]
    tones = (('#f2c81e',), ('#f2c81e', '#f2c81e', '#d8452c'), ('#d8452c', '#f0f0ea', '#f2c81e'), ('#f2c81e',), ('#2a62b0', '#f2c81e'))
    for (a0, a1), colours in zip(blocks, tones):
        m = max(3, round((a1 - a0) * 84 / (3.4, 6, 9)[detail]))
        st = [(at(R + 6.2, a0 + (a1 - a0) * k / m), at(R + 19.0, a0 + (a1 - a0) * k / m), y) for k in range(m + 1)]
        terrace(b, solid, st, detail, 14, colours, 0.9, 0.36, '#e6e2d8', '#c9c4b6', aisle=5 if detail == 0 else 3, ground=ground, every=1.35)
        rail(b, solid, [p for p, _, _ in st], lambda x, z: y + 0.9, detail, 0.95, '#9aa0a4', step=3, hard=False)
        if detail < 2:
            for p, q, _ in (st[0], st[-1]):
                rail(b, solid, [p, q], lambda x, z, p=p, q=q: y + 0.9 + 14 * 0.36 * math.dist((x, z), p) / math.dist(p, q), detail, 1.0, '#9aa0a4', step=2.6, hard=False)
    # ---- the grassy bank to the west, stepped with low stone walls where people sit ----
    for r in (R + 9, R + 13, R + 17, R + 21, R + 25):
        a0, a1 = 2.42, 3.62
        m = (40, 20, 8)[detail]
        for k in range(m):
            p, q = at(r, a0 + (a1 - a0) * k / m), at(r, a0 + (a1 - a0) * (k + 1) / m)
            if not inside(mix(p, q, 0.5), yard):
                continue
            h = min(ground(*p), ground(*q))
            c = mix(p, q, 0.5)
            b.box('stone', (c[0], h + 0.1, c[1]), (math.dist(p, q) + 0.04, 0.75, 0.5), '#b5aea0', math.atan2(-(q[1] - p[1]), q[0] - p[0]), skip=('bottom',))
            if detail == 0:
                solid.box('collision', (c[0], h + 0.1, c[1]), (math.dist(p, q), 0.75, 0.5), yaw=math.atan2(-(q[1] - p[1]), q[0] - p[0]))
    # ---- the pavilion, the media centre, the practice hall and the offices ----
    def house(ident, floors, rise, colour, seed, look=(cx, cz), balcony=True, trim='#2a62b0'):
        o = Block(s, off_road(outline_of('cricket', ident), segments), floors, rise, 'render', colour)
        d = o.facing(*look, 4)
        for w in o.walls:
            if w is d and balcony:
                continue
            for f in range(floors):
                k = max(1, round(w.length / 3.4))
                for i in range(k):
                    if w.length > 3:
                        panes(w, w.length * (i + 0.5) / k, f * rise + 0.95, min(1.9, w.length / k - 0.7), 1.4, detail, 2)
            w.slab('render', -0.1, w.length + 0.1, o.high - 0.4, o.high, 0.2, trim)
        if balcony:
            for f in range(floors):
                d.quad('glass', 0.5, d.length - 0.5, f * rise + 0.3, f * rise + 2.5, 0.05, GLASS)
                d.slab('render', -0.2, d.length + 0.2, (f + 1) * rise - 0.3, (f + 1) * rise, 2.2, '#dcd8cc')
                if f and detail < 2:
                    rail(b, solid, [d.at(0, 0, 2.05)[::2], d.at(d.length, 0, 2.05)[::2]], lambda x, z, h=o.y + f * rise: h, detail, 1.0, '#e9e6de', 0.4, step=2.4, hard=False)
                if detail < 2:
                    for k in range(5):
                        d.slab('render', 0.05 + k * (d.length - 0.3) / 4, 0.25 + k * (d.length - 0.3) / 4, f * rise, (f + 1) * rise - 0.3, 2.1, '#dcd8cc', 1.85)
        o.parapet(0.8, 'render', colour, trim)
        o.roof(seed, 1, 1, cabin=False)
        return o, d
    pav, face = house(1164099148, 2, 3.4, '#b9bab6', 61)
    board(face, face.length / 2, 7.0, min(12, face.length - 0.6), 1.5, 0.3, '#1d3f8f', [('tuCricketEn', 0.5, '#ffffff'), ('tuCricket', 0.5, '#f3d34a')], detail)
    med, face = house(780488424, 3, 3.2, '#ecebe4', 62, trim='#c8202a')
    board(face, face.length / 2, 9.7, 9, 0.9, 0.3, '#c8202a', [('media', 0.5, '#ffffff')], detail)
    house(1164099149, 1, 3.6, '#c9c4b6', 63)
    for k, ident in enumerate((598712389, 1164099150)):
        house(ident, 2, 3.2, '#d9d2c2', 64 + k, look=(cx, cz))
    hall = Block(s, off_road(outline_of('cricket', 954501494), segments), 1, 5.0, 'render', '#d6dcd8')
    long = max(hall.walls, key=lambda w: w.length)
    for w in hall.walls:
        for k in range(max(1, round(w.length / 4))):
            panes(w, (k + 0.5) * w.length / max(1, round(w.length / 4)), 2.6, 2.4, 1.3, detail, 2)
    # Its arched green roof.
    deep = min(w.length for w in hall.walls if w.length > 4)
    m = (8, 5, 3)[detail]
    for k in range(m):
        a0, a1 = k * math.pi / m, (k + 1) * math.pi / m
        p = lambda u, a: long.at(u, 5.0 + 3.2 * math.sin(a), -deep / 2 + (deep / 2 + 0.6) * math.cos(a))
        b.face('metal', [p(-0.5, a0), p(long.length + 0.5, a0), p(long.length + 0.5, a1), p(-0.5, a1)], '#2f7a55' if k % 2 else '#3a8a62')
    for u, sg in ((0, 1), (long.length, -1)):
        f = [long.at(u, 5.0 + 3.1 * math.sin(k * math.pi / m), -deep / 2 + deep / 2 * math.cos(k * math.pi / m)) for k in range(m + 1)]
        b.face('render', f if sg > 0 else f[::-1], '#d6dcd8')
    # ---- sight screens, scoreboard, six floodlight towers ----
    for sg in (-1, 1):
        p = (cx + E1[0] * sg * (R + 1.0), cz + E1[1] * sg * (R + 1.0))
        w = Wall(b, (p[0] - sg * F1[0] * 5, p[1] - sg * F1[1] * 5), (p[0] + sg * F1[0] * 5, p[1] + sg * F1[1] * 5), y + 0.5)
        for v in (w, Wall(b, w.at(w.length, 0)[::2], w.a, y + 0.5)):
            v.slab('cloth', 0, v.length, 0, 5.2, 0.08, '#17191a', -0.02)
        if detail < 2:
            for u in (0.3, 5, 9.7):
                q = w.at(u, 0, -1.8)
                beam(b, 'metal', w.at(u, 4.8, 0), (q[0], y, q[2]), 0.08, '#4b5054')
                b.tube('paint', (w.at(u, 0)[0], y + 0.05, w.at(u, 0)[2]), 0.22, 0.22, 0.4, 8, '#2b2e31')
        if detail == 0:
            q = w.at(5, 0)
            solid.box('collision', (q[0], y + 2.6, q[2]), (10, 5.2, 0.4), yaw=w.yaw)
    p = at(R + 24, 0.95)
    face = math.atan2(cx - p[0], cz - p[1])
    k = (math.cos(face), math.sin(face))
    g = ground(*p)
    w = Wall(b, (p[0] - k[0] * 6, p[1] + k[1] * 6), (p[0] + k[0] * 6, p[1] - k[1] * 6), max(g, y) + 6.4)
    w.slab('paint', 0, 12, 0, 5.4, 0.2, '#14251c', -0.5)
    Wall(b, w.at(12, 0, -0.5)[::2], w.at(0, 0, -0.5)[::2], w.y).quad('metal', 0, 12, 0, 5.4, 0, '#8f959a')
    for u in (1, 11):
        w.slab('metal', u - 0.2, u + 0.2, g - w.y - 0.5, 0, 0, '#8f959a', -0.4)
        if detail == 0:
            q = w.at(u, 0, -0.2)
            solid.box('collision', (q[0], g + 1.5, q[2]), (0.5, 3, 0.5))
    if detail < 2:
        w.write('nepalTeam', 3.2, 3.9, 0.72, 0.24, '#ffffff')
        w.write('visitors', 8.6, 3.9, 0.6, 0.24, '#ffffff')
        w.write('overs', 6, 0.6, 0.7, 0.24, '#f3d34a')
        for u in (3.2, 8.6):
            w.slab('lamp', u - 1.5, u + 1.5, 1.7, 3.3, 0.24, '#ffb04c', 0.2)
    for k in range(6):
        for r in (R + 26, R + 23, R + 21):
            p = at(r, -0.68 + k * math.tau / 6)
            if inside(p, yard) and not any(inside(p, q) or near_line(p, q) < 3 for q in trodden) and clearance(p, segments) > 3:
                break
        mast(b, solid, p[0], ground(*p), p[1], 38, math.atan2(cx - p[0], cz - p[1]), detail, 'lattice')
    # ---- the wall, the gate on the university road, a paved way in, tall trees behind the bank ----
    gx, gz, ex, ez, wide = CRICKET_GATE
    gateway(s, (gx, gz), (ex, ez), wide, segments, detail, 'brick', 4.4, ('tuCricket', 'tuCricketEn'), '#ffffff', '#1d3f8f', '#2a4f86')
    runs = compound(s, yard, segments, [(gx, gz, wide / 2 + 1.4)], trodden, detail, 2.0, 'brick', '#ffffff', '#e6dcc0', rail='#2a4f86')
    painted(s, runs, (gx - 9, gz + 6), 'tuCricketEn', 0.55, '#1d3f8f', detail)
    n = cricket_drive()
    apron(b, CRICKET_GATE, ground, segments, (n[0][0] - n[1][0], n[0][1] - n[1][1]), detail)
    campus.drive(b, cricket_drive(), 2.6, ground, segments, detail, dashes=False)
    if detail < 2:
        for k in range(4):
            p = at(R + 23.0, 1.0 + k * 0.32)
            if inside(p, yard):
                bench(b, solid, p[0], ground(*p), p[1], math.atan2(cx - p[0], cz - p[1]), detail)
    off = lambda p: math.dist(p, (cx, cz)) < R + 22.5 or any(inside(p, q) or near_line(p, q) < 3.5 for q in trodden) or near_line(p, cricket_drive(), False) < 5
    trees_in(s, lists, yard, segments, 34, 7, off, (1.3, 1.9), 6.0)
    for k in range(3):
        p = at(R + 5.0, PAV + 0.05 + k * 0.045)
        flag(b, *p, y, 9, detail)
    return b


def cricket_drive():
    x, z, ex, ez, _ = CRICKET_GATE
    n = (-ez, ex) if -ez * (OVAL[0] - x) + ex * (OVAL[1] - z) > 0 else (ez, -ex)
    return [(x - n[0] * 16, z - n[1] * 16), (x, z), (x + n[0] * 14, z + n[1] * 14), (-7363, 1240)]


def clears(name):
    if name == 'stadium':
        return [[list(p) for p in grown(outline_of('stadium', 16232252), 1.0)]]
    return [[list(p) for p in outline_of('cricket', 200250964)]]


def grounds(name):
    return clears(name)


def drives(name):
    x, z, ex, ez, wide = GATE if name == 'stadium' else CRICKET_GATE
    out = [mouth(x, z, ex, ez, wide, 9)]
    if name == 'cricket':
        out += campus.along([(*p, 2.6) for p in cricket_drive()])
    return out


SITES = [('stadium', stadium, [-5022, -664, -4855, -443]), ('cricket', cricket, [-7467, 1186, -7220, 1436])]
