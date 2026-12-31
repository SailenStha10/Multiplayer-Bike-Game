# What the public grounds share (arena.py, royal.py, army.py, funpark.py): outlines from the map, seats
# in rows, floodlights, benches, lamps, paths, balustrades and turned stone.
import json, math
from common import DATA, chance, clearance, inside, seg_distance
from facade import Wall
from temples import beam

PLACES = json.load(open(f'{DATA}/places.json'))


def outline_of(site, ident):
    """A mapped outline, its corners once each."""
    o = next(o for o in PLACES[site] if o['id'] == ident and len(o['p']) > 1)
    p = [tuple(q) for q in o['p']]
    return p[:-1] if math.dist(p[0], p[-1]) < 0.05 else p


def middle(p):
    return (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))


def mix(a, c, f):
    return tuple(a[i] + (c[i] - a[i]) * f for i in range(len(a)))


def turn(p):
    return sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(p, p[1:] + p[:1]))


def area(p):
    return abs(turn(p)) / 2


def grown(ring, by):
    """An outline pushed outward."""
    c = middle(ring)
    return [mix(c, p, 1 + by / math.dist(p, c)) for p in ring]


def flat(b, mat, pts, y, colour, under=False):
    """A level or draped face seen from above: `y` is a height or gives one for a point."""
    pts = list(pts)
    if (turn(pts) > 0) != under:
        pts = pts[::-1]
    b.face(mat, [(p[0], y(*p) if callable(y) else y, p[1]) for p in pts], colour)


def band(b, mat, line, o0, o1, y, colour, closed=False):
    """A strip along a line between two offsets to its left and right."""
    n = len(line)
    side = []
    for i in range(n):
        a, c = (line[i - 1], line[(i + 1) % n]) if closed else (line[max(0, i - 1)], line[min(n - 1, i + 1)])
        l = math.dist(a, c) or 1
        side.append((-(c[1] - a[1]) / l, (c[0] - a[0]) / l))
    at = lambda i, o: (line[i % n][0] + side[i % n][0] * o, line[i % n][1] + side[i % n][1] * o)
    for i in range(n if closed else n - 1):
        flat(b, mat, [at(i, o0), at(i + 1, o0), at(i + 1, o1), at(i, o1)], y, colour)


def apron(b, gate, ground, segments, out, detail, deep=30):
    """Tarmac from a gate (x, z, along x, along z, width) to the nearest road in the direction `out`."""
    x, z, ex, ez, wide = gate
    l = math.hypot(*out)
    o, half = (out[0] / l, out[1] / l), wide / 2 + 0.2
    at = lambda u, v: (x + ex * u + o[0] * v, z + ez * u + o[1] * v)
    for i in range(6):
        u0, u1 = -half + 2 * half * i / 6, -half + 2 * half * (i + 1) / 6
        reach = next((v * 0.5 for v in range(2, deep * 2) if clearance(at((u0 + u1) / 2, v * 0.5), segments) < -0.25), 0)
        n = max(1, math.ceil((reach + 3) / 2.0))
        for k in range(n if reach else 0):
            v0, v1 = -3 + (reach + 3) * k / n, -3 + (reach + 3) * (k + 1) / n
            flat(b, 'tarmac', [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], lambda x, z: ground(x, z) + 0.05, '#ffffff')


def fence(b, p, q, y0, y1, colour, mat='render'):
    """An upright face seen from both sides."""
    for a, c in ((p, q), (q, p)):
        w = Wall(b, a, c, 0)
        w.quad(mat, 0, w.length, y0, y1, 0.02, colour)


def posts(line, step):
    """Points every `step` metres along a line, with the way it runs."""
    out, carry = [], 0.0
    for a, c in zip(line, line[1:]):
        l = math.dist(a, c)
        t = carry
        while t < l:
            out.append((mix(a, c, t / l), ((c[0] - a[0]) / l, (c[1] - a[1]) / l)))
            t += step
        carry = t - l
    return out


def rail(b, solid, line, ground, detail, high=1.0, colour='#e9e6de', bars=0.0, mat='metal', step=2.0, thick=0.05, foot=0.0, hard=True):
    """Posts and level bars along a line, with uprights every `bars` metres if asked."""
    spots = [p for p, _ in posts(line, step)] + [line[-1]]
    for p, q in zip(spots, spots[1:]):
        l = math.dist(p, q)
        if l < 0.1:
            continue
        m, yaw = mix(p, q, 0.5), math.atan2(-(q[1] - p[1]), q[0] - p[0])
        yp, yq = ground(*p) + foot, ground(*q) + foot
        if detail < 2:
            b.box(mat, (p[0], yp + high / 2 - 0.1, p[1]), (thick * 1.6, high + 0.2, thick * 1.6), colour, yaw, skip=('bottom',))
        for h in (high, high * 0.5) if detail < 2 else (high,):
            beam(b, mat, (p[0], yp + h, p[1]), (q[0], yq + h, q[1]), thick, colour)
        if bars and detail == 0:
            for k in range(1, max(2, round(l / bars))):
                r = mix(p, q, k * bars / l) if k * bars < l else None
                if r:
                    b.box(mat, (r[0], (yp + yq) / 2 + high * 0.5, r[1]), (0.03, high * 0.92, 0.03), colour, yaw, skip=('bottom', 'top'))
        if hard and detail == 0:
            solid.box('collision', (m[0], (yp + yq) / 2 + high / 2, m[1]), (l, high, 0.16), yaw=yaw)


def bench(b, solid, x, y, z, yaw, detail, colour='#2f8a5a', long=1.7):
    """A slatted park bench looking along `yaw`."""
    if detail == 2:
        return
    c, s = math.cos(yaw), math.sin(yaw)
    at = lambda u, h, v: (x + c * u + s * v, y + h, z - s * u + c * v)
    for v in ((-0.18, 0.02, 0.2) if detail == 0 else (0,)):
        b.box('paint', at(0, 0.45, v), (long, 0.04, 0.16 if detail == 0 else 0.5), colour, yaw)
    for h in (0.68, 0.88) if detail == 0 else (0.75,):
        b.box('paint', at(0, h, -0.32), (long, 0.13, 0.035), colour, yaw)
    for u in (-long / 2 + 0.12, long / 2 - 0.12):
        b.box('metal', at(u, 0.22, 0), (0.06, 0.46, 0.5), '#3a3f42', yaw, skip=('bottom',))
        b.box('metal', at(u, 0.68, -0.34), (0.06, 0.55, 0.05), '#3a3f42', yaw)
    if detail == 0:
        solid.box('collision', at(0, 0.4, 0), (long, 0.8, 0.6), yaw=yaw)


def lamp(b, solid, x, y, z, detail, high=4.2, colour='#e8e6df', heads=1, yaw=0.0):
    b.tube('metal', (x, y - 0.1, z), 0.09, 0.06, high, (8, 5, 3)[detail], colour, cap=False)
    if detail < 2:
        b.tube('metal', (x, y - 0.1, z), 0.2, 0.14, 0.7, 8, '#8a3b2c')
    for k in range(heads):
        o = 0 if heads == 1 else (k - (heads - 1) / 2) * 1.3
        p = (x + math.cos(yaw) * o, y + high, z - math.sin(yaw) * o)
        if heads > 1 and detail < 2:
            beam(b, 'metal', (x, y + high - 0.5, z), p, 0.05, colour)
        b.blob('lamp', (p[0], p[1] + 0.12, p[2]), 0.23, '#f6f1e0', squash=1.0) if heads == 1 else b.box('lamp', p, (0.75, 0.12, 0.3), '#f6f1e0', yaw)
    if detail == 0:
        solid.box('collision', (x, y + 1.2, z), (0.25, 2.4, 0.25))


def mast(b, solid, x, y, z, high, face, detail, kind='round'):
    """A floodlight tower with its rack of lamps turned to `face`, a heading."""
    c, s = math.cos(face), math.sin(face)  # the lamps look along (s, c)
    sides = (12, 8, 5)[detail]
    if kind == 'round':
        b.tube('metal', (x, y - 0.5, z), 0.55, 0.26, high, sides, '#c3c8cc')
    else:
        # A lattice of four legs.
        for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            beam(b, 'metal', (x + i * 1.5, y - 0.4, z + j * 1.5), (x + i * 0.45, y + high, z + j * 0.45), 0.16, '#b9bec2')
        if detail < 2:
            n = 12 if detail == 0 else 6
            for k in range(n):
                f, g = k / n, (k + 1) / n
                r, q = 1.5 - 1.05 * f, 1.5 - 1.05 * g
                h0, h1 = y + high * f, y + high * g
                for (i, j), (u, v) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
                    beam(b, 'metal', (x + i * r, h0, z + j * r), (x + u * q, h1, z + v * q), 0.07, '#b9bec2')
    b.box('render', (x, y + 0.1, z), (3.6, 1.0, 3.6) if kind != 'round' else (1.8, 1.0, 1.8), '#b7b2a6', face, skip=('bottom',))
    rows, cols = 5, 7
    w = Wall(b, (x - c * 3.1 + s * 0.6, z + s * 3.1 + c * 0.6), (x + c * 3.1 + s * 0.6, z - s * 3.1 + c * 0.6), y + high - 2.2)
    w.slab('metal', 0, w.length, -0.1, 4.9, 0.0, '#8f959a', -0.1)
    for i in range(rows if detail < 2 else 0):
        for j in range(cols):
            u, h = (j + 0.5) * w.length / cols, 0.45 + i * 0.95
            w.slab('lamp', u - 0.32, u + 0.32, h - 0.3, h + 0.3, 0.16, '#fdf6e0', 0.0)
    if detail == 2:
        w.quad('lamp', 0.2, w.length - 0.2, 0.2, 4.7, 0.1, '#d9d6c8')
    if detail == 0:
        solid.box('collision', (x, y + 1.5, z), (3.2, 4, 3.2) if kind != 'round' else (1.6, 4, 1.6))


def seat(b, x, y, z, yaw, colour, wide=0.62):
    """One plastic seat: its pan and its back."""
    c, s = math.cos(yaw), math.sin(yaw)
    at = lambda u, h, v: (x + c * u + s * v, y + h, z - s * u + c * v)
    h = wide / 2 - 0.04
    b.face('paint', [at(-h, 0.36, 0.2), at(h, 0.36, 0.2), at(h, 0.33, -0.2), at(-h, 0.33, -0.2)], colour)
    b.face('paint', [at(-h, 0.36, -0.18), at(h, 0.36, -0.18), at(h * 0.86, 0.74, -0.27), at(-h * 0.86, 0.74, -0.27)], colour)


def terrace(b, solid, stations, detail, rows, colours, front=1.5, rise=0.42, wall='#e6e2d8', back='#d8cfc0', aisle=7, ground=None, seats=True, every=1.0, tone='#bdb8ac'):
    """Stepped seating between two matched lines: stations are (inner point, outer point, foot height).
    The stand looks from the outer line to the inner. Returns the height of its top step."""
    n = len(stations) - 1
    top = front + rise * rows
    for i in range(n):
        (a, d, ya), (c, e, yc) = stations[i], stations[i + 1]
        y0 = min(ya, yc)
        lay = lambda r: (mix(a, d, r / rows), mix(c, e, r / rows))
        # The wall along the field, a tread and a riser for each row, and one long slope from afar.
        p, q = a, c
        w = Wall(b, p, q, 0)
        toward = ((p[0] + q[0]) / 2 - (d[0] + e[0]) / 2) * w.n[0] + ((p[1] + q[1]) / 2 - (d[1] + e[1]) / 2) * w.n[1]
        flip = toward < 0
        if flip:
            w = Wall(b, q, p, 0)
        w.quad('render', 0, w.length, y0 - 0.5, y0 + front, 0, wall)
        yaw = w.yaw
        way = i % aisle == 0
        step = 1 if detail == 0 else 3 if detail == 1 else rows
        tones = colours[(i // aisle) % len(colours)]
        for r in range(0, rows, step):
            m = min(rows, r + step)
            y = y0 + front + rise * m
            u0, u1 = lay(r)
            v0, v1 = lay(m)
            land = ground and max(ground(*mix(v0, v1, 0.5)), ground(*mix(u0, u1, 0.5)))
            if detail == 2:
                flat(b, 'paint' if seats and not way else 'render', [u0, u1, v1, v0], lambda x, z, s=(u0, u1): y0 + front + (0 if min(math.dist((x, z), k) for k in s) < 0.05 else rise * rows), tones if seats and not way else tone)
                continue
            f = Wall(b, *((u1, u0) if flip else (u0, u1)), 0)
            f.quad('render', 0, f.length, y - rise * (m - r), y, 0, '#d3cec2' if not way else '#eceade')
            flat(b, 'render', [u0, u1, v1, v0], y, tone if not way else '#dedacd')
            if way and detail == 0:
                # Half steps up the gangway.
                g0, g1 = mix(u0, u1, 0.12), mix(u0, u1, 0.88)
                h0, h1 = mix(g0, mix(v0, v1, 0.12), 0.5), mix(g1, mix(v0, v1, 0.88), 0.5)
                k = Wall(b, *((h1, h0) if flip else (h0, h1)), 0)
            if seats and not way:
                m0, m1 = mix(u0, v0, 0.62), mix(u1, v1, 0.62)
                l = math.dist(m0, m1)
                if detail == 1:
                    f = Wall(b, *((m1, m0) if flip else (m0, m1)), y)
                    f.quad('paint', 0.1, f.length - 0.1, 0.1, 0.7, 0, tones)
                    continue
                k = max(1, int(l / (0.62 * every)))
                for j in range(k):
                    s = mix(m0, m1, (j + 0.5) / k)
                    seat(b, s[0], y, s[1], yaw, tones, l / k)
        # The outside, down to the ground.
        yo = min(ground(*d), ground(*e)) if ground else y0
        o = Wall(b, *((d, e) if not flip else (e, d)), 0)
        o = Wall(b, *((e, d) if not flip else (d, e)), 0)
        if y0 + top > yo:
            o.quad('render', 0, o.length, yo - 0.6, y0 + top + 1.1, 0, back)
            o.slab('render', 0, o.length, y0 + top + 1.0, y0 + top + 1.2, 0.12, '#f0ece2', -0.2)
            inner = Wall(b, *((d, e) if not flip else (e, d)), 0)
            inner.quad('render', 0, inner.length, y0 + top, y0 + top + 1.1, 0.2, back)
        if detail == 0:
            h = lambda p, y: (p[0], y, p[1])
            s = [h(a, y0 + front), h(c, y0 + front), h(e, y0 + top), h(d, y0 + top)]
            solid.face('collision', s)
            solid.face('collision', s[::-1])
            Wall(solid, a, c, 0).quad('collision', 0, math.dist(a, c), y0 - 0.5, y0 + front, 0, '#ffffff')
            Wall(solid, d, e, 0).quad('collision', 0, math.dist(d, e), yo - 0.6, y0 + top + 1.1, 0, '#ffffff')
    # Both ends closed, stepping with the seats.
    for (a, d, y0), last in ((stations[0], False), (stations[-1], True)):
        yo = min(ground(*mix(a, d, k / 6)) for k in range(7)) - 0.6 if ground else y0 - 0.5
        for p, q in ((a, d), (d, a)):
            w = Wall(b, p, q, 0)
            up = p is a
            f = [w.at(0, yo, 0.02), w.at(w.length, yo, 0.02), w.at(w.length, y0 + (top if up else front) + (1.1 if up else 0.3), 0.02), w.at(0, y0 + (front if up else top) + (0.3 if up else 1.1), 0.02)]
            b.face('render', f, back)
        if detail == 0:
            Wall(solid, a, d, 0).quad('collision', 0, math.dist(a, d), yo, y0 + front, 0, '#ffffff')
    return top


def baluster_line(b, solid, line, y, detail, colour='#f1ece0', high=0.95, mat='render', gap=0.42, pier=3.2, hard=True):
    """A classical balustrade: turned posts under a rail, a square pier every few metres. `y` as for flat()."""
    h = lambda p: y(*p) if callable(y) else y
    spots = [p for p, _ in posts(line, pier)] + [line[-1]]
    for p, q in zip(spots, spots[1:]):
        l = math.dist(p, q)
        if l < 0.3:
            continue
        m, yaw, base = mix(p, q, 0.5), math.atan2(-(q[1] - p[1]), q[0] - p[0]), h(mix(p, q, 0.5))
        b.box(mat, (m[0], base + 0.06, m[1]), (l, 0.22, 0.3), colour, yaw, skip=('bottom',))
        b.box(mat, (m[0], base + high - 0.07, m[1]), (l, 0.14, 0.32), colour, yaw)
        if detail == 0:
            k = max(2, round(l / gap))
            for i in range(k):
                r = mix(p, q, (i + 0.5) / k)
                b.tube(mat, (r[0], base + 0.16, r[1]), 0.1, 0.055, high * 0.42, 6, colour, cap=False)
                b.tube(mat, (r[0], base + 0.16 + high * 0.42, r[1]), 0.055, 0.09, high * 0.3, 6, colour, cap=False)
            if hard:
                solid.box('collision', (m[0], base + high / 2, m[1]), (l, high, 0.3), yaw=yaw)
        elif detail == 1:
            b.box(mat, (m[0], base + high / 2, m[1]), (l, high * 0.7, 0.08), '#d6d1c4', yaw)
    for p in spots if detail < 2 else ():
        base = h(p)
        b.box(mat, (p[0], base + high / 2, p[1]), (0.44, high + 0.1, 0.44), colour, 0, skip=('bottom',))
        b.box(mat, (p[0], base + high + 0.08, p[1]), (0.56, 0.12, 0.56), colour)


def urn(b, x, y, z, size, detail, colour='#f1ece0', planted=True, seed=0):
    """A stone urn on its foot, with a fern or flowers in it."""
    from facade import flowers
    from parks import lathe
    n = (14, 8, 5)[detail]
    k = size
    lathe(b, 'render', x, z, [(0.3 * k, y), (0.3 * k, y + 0.08 * k), (0.12 * k, y + 0.16 * k), (0.1 * k, y + 0.3 * k), (0.34 * k, y + 0.5 * k), (0.44 * k, y + 0.8 * k), (0.52 * k, y + 0.86 * k), (0.4 * k, y + 0.86 * k), (0.38 * k, y + 0.78 * k)], n, colour)
    if planted and detail == 0:
        for q in range(12):
            a, r = q * math.tau / 12 + seed, 0.4 * k
            c, s = math.cos(a), math.sin(a)
            t = (-s * 0.06 * k, c * 0.06 * k)
            b.face('foliage', [(x, y + 0.8 * k, z), (x + c * r * 0.7 + t[0], y + 1.25 * k, z + s * r * 0.7 + t[1]), (x + c * r * 1.5, y + (1.0 + 0.2 * chance(q, seed)) * k, z + s * r * 1.5), (x + c * r * 0.7 - t[0], y + 1.25 * k, z + s * r * 0.7 - t[1])], ('#4c7a36', '#3d6a2c', '#5d8c40')[q % 3])
        flowers(b, x, y + 0.85 * k, z, 0.35 * k, ('#d8506a', '#f0a21c', '#f0eee6'), 8, seed)


def palm(b, solid, x, y, z, high, detail, seed=0):
    """A tall palm: a ringed trunk and a crown of drooping fronds."""
    b.tube('wood', (x, y - 0.2, z), 0.24, 0.15, high, (8, 6, 4)[detail], '#8d8272')
    n = (26, 14, 7)[detail]
    for k in range(n):
        a, tier = k * 2.39996 + seed, k % 3
        c, s, r = math.cos(a), math.sin(a), 2.5 + 0.6 * chance(k, seed)
        pts = [(0.0, 0.0), (0.45, 0.75 - tier * 0.35), (0.8, 0.55 - tier * 0.55), (1.0, -0.15 - tier * 0.6)]
        for (f, h), (g, e) in zip(pts, pts[1:]):
            wf, wg = 0.2 * math.sin(min(1, f + 0.12) * math.pi) + 0.03, 0.2 * math.sin(min(1, g + 0.05) * math.pi) + 0.01
            p = lambda q, hh, w, drop: (x + c * r * q - s * w, y + high - 0.2 + hh - drop, z + s * r * q + c * w)
            tone = ('#4f7f34', '#3f6c2b', '#5f8e3c')[k % 3]
            for side in (1, -1):
                b.face('foliage', [p(f, h, 0, 0), p(g, e, 0, 0), p(g, e, side * wg, 0.16), p(f, h, side * wf, 0.16)], tone)
    if detail == 0:
        solid.box('collision', (x, y + 1.2, z), (0.4, 2.4, 0.4))


def trees_in(site, lists, ring, segments, n, seed, avoid=lambda p: False, size=(1.0, 1.5), apart=5.0, edge=2.5, shrub=False):
    """Scatters trees over an outline, clear of roads and of whatever `avoid` says."""
    from facade import tree
    if site.detail:
        return []
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    put = []
    for k in range(n * 12):
        p = (min(xs) + chance(seed, k) * (max(xs) - min(xs)), min(zs) + chance(k, seed, 5) * (max(zs) - min(zs)))
        if len(put) >= n:
            break
        if not inside(p, ring) or clearance(p, segments) < edge or avoid(p) or any(math.dist(p, q) < apart for q in put):
            continue
        put.append(p)
        tree(site, lists, *p, round(size[0] + (size[1] - size[0]) * chance(k, 3, seed), 2), shrub=shrub)
    return put


def near_line(p, line, closed=True):
    return min(seg_distance(p, a, c) for a, c in zip(line, line[1:] + (line[:1] if closed else [])))
