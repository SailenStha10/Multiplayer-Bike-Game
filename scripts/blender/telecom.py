# Nepal Telecom: the white and blue tower at Sundhara beside Dharahara, the exchange behind it, and the
# central office at Bhadrakali.
#
# Measured: outlines from OpenStreetMap (campus.json); six floors as mapped.
# From photos (CREDITS.md): white panels, long bands of blue glass, the rounded front stepping back at
# the top under a ring of aerials, the red and white mast; the central office's white panel with its
# blue name band over blue and green glass, between brick wings.
# ESTIMATED: heights, the crown's size and place, the mast, the backs. The firm's emblem is left out.
import math
import campus
from campus import Block, board, mix2, off_road, porch
from common import Build, clearance
from facade import Site
from parks import disc, lathe

WHITE, JOINT, BLUE, NAVY = '#f4f6f7', '#b9c1c8', '#1f56b5', '#1b3f8c'
TOWER, EXCHANGE, OFFICE = 135742430, 205183202, 112654808


def curved(p, most=40):
    """The outline with its gentle corners rounded, so that a curve drawn with few points looks like one."""
    for _ in range(2):
        out = []
        for a, m, c in zip(p[-1:] + p[:-1], p, p[1:] + p[:1]):
            u, v = math.atan2(m[1] - a[1], m[0] - a[0]), math.atan2(c[1] - m[1], c[0] - m[0])
            turn = abs((v - u + math.pi) % math.tau - math.pi)
            if 0.05 < turn < math.radians(most) and min(math.dist(a, m), math.dist(m, c)) < 14:
                out += [mix2(m, a, 0.25), mix2(m, c, 0.25)]
            else:
                out.append(m)
        p = out
    return p


def banded(o, detail, sill=1.0, tall=1.75, from_=0, thick=0.35):
    """White panels with a band of blue glass right round every floor."""
    for w in o.walls:
        for f in range(from_, o.floors):
            y = f * o.rise
            w.quad('blueglass', 0, w.length, y + sill, y + sill + tall, 0.05, BLUE)
            if detail < 2:
                # The panels stand proud of the glass, so each floor reads as a band.
                w.slab('paint', -0.04, w.length + 0.04, y + sill + tall, y + o.rise + sill - 0.02 if f < o.floors - 1 else y + o.rise, thick, WHITE)
                w.quad('paint', 0, w.length, y + o.rise - 0.02, y + o.rise + 0.02, thick + 0.01, JOINT)
                n = max(1, round(w.length / 1.7))
                for k in range(n):
                    u = k * w.length / n
                    w.quad('paint', u - 0.03, u + 0.03, y + sill, y + sill + tall, 0.07, '#dfe6ec')
                    if detail == 0:
                        w.quad('paint', u - 0.015, u + 0.015, y + sill + tall, y + o.rise + (sill if f < o.floors - 1 else 0), thick + 0.012, JOINT)


def mast(b, solid, x, z, y, high, detail):
    """An open mast, red and white by turns."""
    n = round(high / 2)
    for k in range(n):
        r0, r1 = 0.9 - 0.6 * k / n, 0.9 - 0.6 * (k + 1) / n
        colour = '#c7332c' if k % 2 == 0 else '#eceae4'
        if detail == 2:
            b.box('metal', (x, y + (k + 0.5) * high / n, z), (r0, high / n, r0), colour)
            continue
        q = lambda r: [(x + r * i, z + r * j) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        lo, hi = q(r0), q(r1)
        for i in range(4):
            a, c, d = lo[i], hi[i], hi[(i + 1) % 4]
            for p, s, t in ((a, c, 0.06), (a, d, 0.035)):
                y0, y1 = y + k * high / n, y + (k + 1) * high / n
                e = (0.7 * t, -0.7 * t) if i % 2 else (0.7 * t, 0.7 * t)
                f = [(p[0] - e[0], y0, p[1] - e[1]), (p[0] + e[0], y0, p[1] + e[1]), (s[0] + e[0], y1, s[1] + e[1]), (s[0] - e[0], y1, s[1] - e[1])]
                b.face('metal', f, colour)
                b.face('metal', f[::-1], colour)
        for h in (0.45,):
            b.box('paint', (x + r0 + 0.2, y + (k + h) * high / n, z), (0.3, 1.1, 0.25), '#e8e8e4') if k > n * 0.55 and detail == 0 else None
    b.box('metal', (x, y + high + 1.2, z), (0.06, 2.4, 0.06), '#c9ccd0')


def tower(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-5155, -1105), 0.15, detail)
    segments = world.near((-5225, -1140, -5110, -1070), 20)
    s.segments = segments
    plan = curved(off_road(campus.ring('telecom', TOWER)['p'][:-1], segments, 1.6))
    o = Block(s, plan, 6, 3.9, 'paint', WHITE, plinth_colour='#8f959b')
    banded(o, detail, from_=1)
    # The ground floor stands back behind blue glass.
    for w in o.walls:
        w.quad('blueglass', 0.1, w.length - 0.1, 0.5, 3.3, 0.04, BLUE)
        w.slab('paint', -0.05, w.length + 0.05, 3.35, 4.9, 0.45, WHITE)
        if detail < 2:
            n = max(1, round(w.length / 2.6))
            for k in range(n + 1):
                u = min(w.length - 0.12, max(0.12, k * w.length / n))
                w.slab('paint', u - 0.12, u + 0.12, 0, 3.4, 0.1, WHITE)
        w.slab('paint', -0.1, w.length + 0.1, o.high, o.high + 1.0, 0.5, WHITE, -0.25)
        w.quad('paint', w.length, 0, o.high, o.high + 1.0, -0.25, WHITE)
    # The names, on the front that looks to Dharahara and on the one to the junction.
    for at, wide in (((-5165, -1160), 9.0), ((-5090, -1090), 7.0)):
        w = max(o.walls, key=lambda w: (min(w.length, 9) / 9) + ((at[0] - w.at(w.length / 2, 0)[0]) * w.n[0] + (at[1] - w.at(w.length / 2, 0)[2]) * w.n[1]) / max(1, math.dist(at, w.at(w.length / 2, 0)[::2])) - math.dist(at, w.at(w.length / 2, 0)[::2]) / 90)
        board(w, w.length / 2, o.high - 0.55, wide, 1.7, 0.75, NAVY, [('telecom', 0.75, '#ffffff'), ('telecomEn', 0.42, '#ffffff')], detail)
    w = o.facing(-5150, -1160, 5)
    porch(o, w, w.length / 2 - min(3.2, w.length / 2 - 0.3), w.length / 2 + min(3.2, w.length / 2 - 0.3), 3.2, 3.2, WHITE, 2, 0.7, None, post=WHITE)
    # The crown: a round floor set back, a ring of aerials on its roof.
    sides, y = (40, 20, 12)[detail], o.y + o.high
    x, z = CROWN
    lathe(b, 'paint', x, z, [(8.2, y), (8.2, y + 1.0)], sides, WHITE)
    lathe(b, 'blueglass', x, z, [(8.0, y + 1.0), (8.0, y + 2.9)], sides, BLUE)
    lathe(b, 'paint', x, z, [(8.0, y + 2.9), (8.9, y + 3.1), (8.9, y + 3.9), (8.5, y + 3.9), (8.5, y + 3.5)], sides, WHITE)
    disc(b, 'concrete', x, z, y + 3.5, 8.6, sides, '#a9a59b')
    if detail < 2:
        for k in range(12):
            a = k * math.tau / 12
            b.box('paint', (x + 8.05 * math.cos(a), y + 1.95, z + 8.05 * math.sin(a)), (0.25, 1.9, 0.25), WHITE, -a)
        for k in range(9):
            a = k * math.tau / 9 + 0.3
            p = (x + 7.6 * math.cos(a), z + 7.6 * math.sin(a))
            b.box('metal', (p[0], y + 5.4, p[1]), (0.07, 3.8, 0.07), '#b9bdc0')
            b.box('paint', (p[0], y + 6.4, p[1]), (0.28, 1.7, 0.18), '#e9e9e5', -a)
    mast(b, solid, x + 1.5, z, y + 3.5, 15, detail)
    o.roof(91, 2, 0)
    # ---- the exchange behind it ----
    e = Block(s, off_road(campus.ring('telecom', EXCHANGE)['p'][:-1], segments, 0.4), 4, 3.8, 'paint', WHITE)
    banded(e, detail, 1.0, 1.5)
    e.parapet(0.9, 'paint', WHITE, WHITE)
    d = e.facing(-5190, -1160, 8)
    porch(e, d, d.length / 2 - 2.6, d.length / 2 + 2.6, 3.0, 2.6, WHITE, 2, 0.6, None, post=WHITE)
    board(d, d.length / 2, 3.75, min(10, d.length - 1), 1.0, 0.6, NAVY, [('exchange', 0.52, '#ffffff')], detail)
    e.roof(92, 3, 0)
    return b


def office(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4620, -930), 0.2, detail)
    segments = world.near((-4680, -990, -4560, -870), 20)
    s.segments = segments
    o = Block(s, off_road(campus.ring('telecomhq', OFFICE)['p'][:-1], segments, 1.5), 4, 3.6, 'paint', WHITE, plinth_colour='#8f959b')
    # Its front is the long wall nearest a road.
    w = min((w for w in o.walls if w.length > 14), key=lambda w: clearance(w.at(w.length / 2, 0, 1)[::2], segments) - w.length / 20)
    m, half = w.length / 2, min(8.5, w.length / 2 - 0.6)
    # White with blue bands like the tower: the user asked for these colours (in photographs its sides are brick).
    banded(o, detail, 1.0, 1.6)
    o.parapet(0.9, 'paint', WHITE, WHITE)
    o.roof(93, 3, 2)
    w.slab('paint', m - half, m + half, 0, 9.4, 0.7, '#7d868e')
    n, rows = max(4, round(half * 2 / 1.7)), 5
    for i in range(n if detail < 2 else 1):
        for j in range(rows if detail < 2 else 1):
            if detail == 2:
                w.quad('blueglass', m - half + 0.2, m + half - 0.2, 0.3, 9.2, 0.74, BLUE)
                continue
            u, v = m - half + i * half * 2 / n, 0.3 + j * 1.8
            green = 0.28 * n < i + (j % 2) * 0.5 < 0.72 * n and j > 0
            w.quad('blueglass', u + 0.05, u + half * 2 / n - 0.05, v + 0.05, v + 1.75, 0.74, '#1f9a86' if green else '#2447d6')
    w.slab('paint', m - half - 0.6, m + half + 0.6, 9.4, 10.0, 1.5, '#c9ced3')
    w.slab('paint', m - half - 0.3, m + half + 0.3, 10.0, 15.6, 1.1, WHITE, -0.4)
    if detail == 0:
        for k in range(1, 8):
            u = m - half - 0.3 + k * (half * 2 + 0.6) / 8
            w.quad('paint', u - 0.02, u + 0.02, 10.0, 15.6, 1.11, JOINT)
        for k in range(1, 5):
            w.quad('paint', m - half - 0.3, m + half + 0.3, 10.0 + k * 1.12 - 0.02, 10.0 + k * 1.12 + 0.02, 1.11, JOINT)
    w.slab('paint', m - half - 0.3, m + half + 0.3, 12.0, 14.0, 1.2, NAVY, 1.0)
    if detail < 2:
        q = half / 2
        w.write('telecom', m - q, 13.05, 0.72, 1.23, '#ffffff')
        w.write('telecomHq', m - q, 12.3, 0.45, 1.23, '#ffffff')
        w.write('telecomEn', m + q, 13.1, 0.6, 1.23, '#ffffff')
        w.write('telecomHqEn', m + q, 12.35, 0.4, 1.23, '#ffffff')
    porch(o, w, m - 3, m + 3, 3.0, 3.0, WHITE, 2, 0.5, None, post=WHITE)
    return b


CROWN = (-5163.0, -1109.5)
campus.BUILDINGS['telecom'] = ('telecom', (TOWER, EXCHANGE))
campus.BUILDINGS['telecomhq'] = ('telecomhq', (OFFICE,))
SITES = [('telecom', tower, [-5216, -1124, -5120, -1082]), ('telecomhq', office, [-4652, -966, -4586, -890])]
