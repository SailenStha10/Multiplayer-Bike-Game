# Three hospitals (Teaching Hospital, Norvic, Grande) and two engineering campuses (Thapathali, Pulchowk),
# and what every campus shares: boundary walls, gates, drives and name boards.
#
# Measured: every outline, court and drive from OpenStreetMap (campus.json, by scripts/extract-campus.py);
# roof heights from the Google Open Buildings 2.5D survey (2023, CC BY 4.0), to about a metre.
# From photos (CREDITS.md): the fronts' brickwork, bands, windows, colours, porches and signs.
# ESTIMATED: how many windows, the backs, roof plant, porches' depth, gates, planting. The Teaching
# Hospital's outline is one shape on the map: which parts rise a floor higher is read off the survey.
# Norvic is drawn with the front its owners published for the new building. NOT SEEN: every back.
import json, math
from common import DATA, Build, Map, chance, clearance, inside, seg_distance
from facade import GLASS, Site, Wall, boundary, column, flag, flowers, norfolk, outline, pane, sprig, tree
from parks import lathe

PLAN = json.load(open(f'{DATA}/campus.json', encoding='utf-8'))
RED, ORANGE, CREAM, CONCRETE, WHITE = '#ffffff', '#f6d9c8', '#e6dcc0', '#c9c4b8', '#f1eee6'
FRAME, TEAL, DARK = '#e8e6de', '#2c5b50', '#2b2e31'


def ring(site, ident):
    return next(o for o in PLAN[site] if o['id'] == ident and o['kind'] == 'area')


def middle(p):
    return (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))


def off_road(p, segments, keep=0.7):
    """The outline moved bodily off a carriageway, where the game draws a road wider than the map."""
    p = [tuple(q) for q in p]
    for _ in range(24):
        # Along the walls too, not only at the corners.
        line = [mix2(a, b, k / 4) for a, b in zip(p, p[1:] + p[:1]) for k in range(4)]
        c = min(clearance(q, segments) for q in line)
        if c >= keep:
            break
        m = middle(p)
        # Whichever way gains the most room.
        best = max(((dx, dz) for dx, dz in [(math.cos(a), math.sin(a)) for a in [k * math.tau / 16 for k in range(16)]]), key=lambda d: min(clearance((q[0] + d[0] * 0.3, q[1] + d[1] * 0.3), segments) for q in line))
        p = [(q[0] + best[0] * 0.3, q[1] + best[1] * 0.3) for q in p]
    return p


def bored(outer, holes):
    """One ring that runs out to each hole and back, so that a roof can be a single face."""
    out = list(outer)
    for h in holes:
        h = [tuple(q) for q in h]
        h = h[:-1] if math.dist(h[0], h[-1]) < 0.05 else h
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(h, h[1:] + h[:1])) < 0:
            h = h[::-1]
        i, j = min(((i, j) for i in range(len(out)) for j in range(len(h))), key=lambda t: math.dist(out[t[0]], h[t[1]]))
        out = out[:i + 1] + h[j:] + h[:j + 1] + out[i:]
    return out


PASS = 3.1
SIGNS = json.load(open(f'{DATA}/signs.json', encoding='utf-8'))


def crossings(a, c, lanes):
    """Where lanes, each two points and half a width, pass through a wall: stretches along it."""
    out, l = [], math.dist(a, c)
    e = ((c[0] - a[0]) / l, (c[1] - a[1]) / l)
    for p, q, half in lanes:
        d = (q[0] - p[0], q[1] - p[1])
        k = d[0] * e[1] - d[1] * e[0]
        if abs(k) < 1e-6:
            continue
        t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / k
        u = (p[0] + d[0] * t - a[0]) * e[0] + (p[1] + d[1] * t - a[1]) * e[1]
        wide = half * math.hypot(*d) / max(0.35 * math.hypot(*d), abs(k))
        if -0.01 <= t <= 1.01 and -wide < u < l + wide:
            out.append((max(0.0, u - wide), min(l, u + wide)))
    # Those that touch are one.
    out.sort()
    joined = []
    for w in out:
        if joined and w[0] <= joined[-1][1] + 0.5:
            joined[-1] = (joined[-1][0], max(joined[-1][1], w[1]))
        else:
            joined.append(w)
    return joined


def tunnel(o, lanes):
    """The walls and ceiling of those ways, inside the building."""
    for p, q, half in lanes:
        n = max(1, round(math.dist(p, q) / 1.5))
        l = math.dist(p, q)
        side = (-(q[1] - p[1]) / l * half, (q[0] - p[0]) / l * half)
        for k in range(n):
            a, c = mix2(p, q, k / n), mix2(p, q, (k + 1) / n)
            if not inside(mix2(a, c, 0.5), o.deck):
                continue
            y = o.y + PASS
            f = [(a[0] + side[0], a[1] + side[1]), (c[0] + side[0], c[1] + side[1]), (c[0] - side[0], c[1] - side[1]), (a[0] - side[0], a[1] - side[1])]
            o.b.face('concrete', [(x, y, z) for x, z in f], '#b5afa2')
            o.b.face('concrete', [(x, y, z) for x, z in reversed(f)], '#b5afa2')
            for g, h in ((f[0], f[1]), (f[2], f[3])):
                low = min(o.s.ground(*g), o.s.ground(*h)) - 0.3
                r = [(g[0], low, g[1]), (h[0], low, h[1]), (h[0], y, h[1]), (g[0], y, g[1])]
                o.b.face('render', r, '#d9d2c0')
                o.b.face('render', r[::-1], '#d9d2c0')


class Block:
    """A building on an outline: its walls, the height of its floor, its storeys."""

    def __init__(self, s, plan, floors, rise=3.6, mat='brick', colour=RED, holes=(), base=None, plinth=0.45, hard=True, plinth_colour='#b7b0a4', lanes=()):
        self.s, self.b, self.detail = s, s.b, s.detail
        self.ring = outline(plan)
        self.floors, self.rise, self.high = floors, rise, floors * rise
        ys = [s.ground(*q) for q in self.ring]
        self.y = max(ys) + plinth if base is None else base
        self.low = min(ys) - 0.6 - self.y if base is None else 0
        self.walls = []
        courts = []
        for h in holes:
            h = outline(h)[::-1]
            courts.append(h)
        for loop, inner in [(self.ring, False)] + [(h, True) for h in courts]:
            for a, c in zip(loop, loop[1:] + loop[:1]):
                if math.dist(a, c) < 0.15:
                    continue
                w = Wall(s.b, a, c, self.y)
                w.inner, w.upper = inner, base is not None
                # Where a lane goes in under the building the wall stands only over it.
                w.ways = sorted(crossings(a, c, lanes))
                edges = [0.0] + [e for way in w.ways for e in way] + [w.length]
                for u0, u1 in zip(edges[::2], edges[1::2]):
                    if u1 - u0 < 0.05:
                        continue
                    w.quad(mat, u0, u1, 0, self.high, 0, colour)
                    if base is None:
                        w.quad('stone', u0, u1, self.low, 0, 0.03, plinth_colour)
                    if hard and s.detail == 0:
                        Wall(s.solid, a, c, self.y).quad('collision', u0, u1, self.low, self.high, 0, colour)
                for u0, u1 in w.ways:
                    w.quad(mat, u0, u1, PASS, self.high, 0, colour)
                    w.slab('render', u0 - 0.3, u1 + 0.3, PASS, PASS + 0.35, 0.18, CREAM)
                    for u in (u0 - 0.3, u1):
                        w.slab('render', u, u + 0.3, self.low, PASS, 0.18, CREAM)
                self.walls.append(w)
        self.deck = bored(self.ring, holes)
        s.b.face('concrete', [(x, self.y + self.high, z) for x, z in self.deck], '#a9a59b')

    def facing(self, x, z, least=4.0):
        """The wall that looks most squarely at a point, of those long enough."""
        def score(w):
            m = w.at(w.length / 2, 0)
            d = (x - m[0], z - m[2])
            l = math.hypot(*d) or 1
            return (d[0] * w.n[0] + d[1] * w.n[1]) / l * min(1, w.length / 14) - l * 0.002
        return max((w for w in self.walls if w.length > least and not w.inner), key=score)

    def parapet(self, high=0.9, mat='brick', colour=RED, coping=CREAM, eave=0.0, eave_colour=CREAM):
        for w in self.walls:
            if eave:
                w.slab('render', -eave * 0.6, w.length + eave * 0.6, self.high - 0.14, self.high + 0.08, eave, eave_colour)
            w.slab(mat, 0, w.length, self.high, self.high + high, 0.0, colour, -0.24)
            w.quad(mat, w.length, 0, self.high, self.high + high, -0.24, colour)
            w.slab('render', -0.06, w.length + 0.06, self.high + high, self.high + high + 0.12, 0.08, coping, -0.32)

    def roof(self, seed, tanks=3, solar=2, cabin=True):
        """What stands on Nepali roofs: black tanks on stands, solar heaters, a stair cabin, a dish."""
        if self.detail == 2:
            return
        xs, zs = [p[0] for p in self.ring], [p[1] for p in self.ring]
        y, put, tries = self.y + self.high, [], 0
        def spot(r):
            nonlocal tries
            while tries < 400:
                tries += 1
                p = (min(xs) + chance(seed, tries) * (max(xs) - min(xs)), min(zs) + chance(tries, seed, 3) * (max(zs) - min(zs)))
                if all(inside((p[0] + r * dx, p[1] + r * dz), self.deck) for dx in (-1, 0, 1) for dz in (-1, 0, 1)) and all(math.dist(p, q[:2]) > r + q[2] for q in put):
                    put.append((*p, r))
                    return p
        yaw = -math.atan2(self.walls[0].e[1], self.walls[0].e[0])
        if cabin and (p := spot(2.6)):
            self.b.box('render', (p[0], y + 1.3, p[1]), (3.6, 2.6, 4.2), CREAM, yaw, skip=('bottom',))
            self.b.box('render', (p[0], y + 2.7, p[1]), (4.3, 0.18, 4.9), CONCRETE, yaw)
            c, z = math.cos(yaw), math.sin(yaw)
            self.b.box('paint', (p[0] + z * 2.11, y + 1.05, p[1] + c * 2.11), (0.95, 2.1, 0.06), TEAL, yaw)
        for k in range(tanks):
            if p := spot(1.0):
                n = 12 if self.detail == 0 else 6
                self.b.box('concrete', (p[0], y + 0.3, p[1]), (1.5, 0.6, 1.5), '#b5b0a5', yaw, skip=('bottom',))
                lathe(self.b, 'paint', *p, [(0.62, y + 0.6), (0.65, y + 0.75), (0.62, y + 0.95), (0.65, y + 1.15), (0.62, y + 1.35), (0.65, y + 1.55), (0.55, y + 1.8), (0.2, y + 1.95), (0.2, y + 2.05), (0.01, y + 2.07)], n, '#1c1d20' if k % 3 else '#2f6fa8')
        for k in range(solar if self.detail == 0 else 0):
            if p := spot(1.4):
                self.b.box('metal', (p[0], y + 0.05, p[1]), (1.8, 0.1, 1.4), '#8d9298')
                f = [(p[0] - 0.95, y + 0.25, p[1] + 0.8), (p[0] + 0.95, y + 0.25, p[1] + 0.8), (p[0] + 0.95, y + 1.25, p[1] - 0.6), (p[0] - 0.95, y + 1.25, p[1] - 0.6)]
                self.b.face('glass', f, '#ffffff')
                self.b.face('metal', f[::-1], '#8d9298')
                self.b.box('metal', (p[0], y + 1.42, p[1] - 0.72), (2.1, 0.42, 0.42), '#d6dade')


def panes(w, u, y, wide, high, detail, n=3, frame=FRAME, out=0.05, sill=None, transom=0.72):
    """A run of framed casements, `n` side by side."""
    a, c = u - wide / 2, u + wide / 2
    if detail == 2:
        w.quad('glass', a, c, y, y + high, out, GLASS)
        return
    if detail == 1:
        # From further off: a pale frame, dark glass, one bar.
        w.quad('paint', a, c, y, y + high, out, frame)
        w.quad('glass', a + 0.07, c - 0.07, y + 0.07, y + high - 0.07, out + 0.03, GLASS)
        w.quad('paint', u - 0.04, u + 0.04, y, y + high, out + 0.06, frame)
        return
    step = wide / n
    near = y < 2 and not getattr(w, 'upper', False)
    # A pale frame with the panes laid on it; bars that stand out only where someone can come close.
    w.quad('paint', a, c, y, y + high, out, frame)
    for k in range(n):
        p, q = a + k * step + 0.05, a + (k + 1) * step - 0.05
        w.quad(pane(w, u, y, k), p, q, y + 0.07, y + high - 0.07, out + 0.015, GLASS)
        # Here and there a curtain is drawn.
        if chance(w.a[0] + u, y, k) > 0.86:
            w.quad('paint', p + 0.03, q - 0.03, y + 0.1, y + high * transom, out + 0.025, ('#7d97b8', '#d9d2c0', '#5f7f9f')[k % 3])
    if not near:
        w.quad('paint', a, c, y + high * transom, y + high * transom + 0.07, out + 0.035, frame)
    else:
        for h in (y, y + high * transom, y + high - 0.07):
            w.slab('paint', a, c, h, h + 0.07, out + 0.06, frame, out)
        for k in range(n + 1):
            x = min(c - 0.08, max(a, a + k * step - 0.04))
            w.slab('paint', x, x + 0.08, y, y + high, out + 0.07, frame, out)
    if sill:
        w.slab('paint', a - 0.1, c + 0.1, y - 0.14, y, 0.17, sill)


def cooler(w, u, y):
    """An air conditioner's box on brackets."""
    x, h, z = w.at(u, y, 0.32)
    w.b.box('paint', (x, h, z), (0.86, 0.6, 0.34), '#dedbd2', w.yaw)
    x, h, z = w.at(u, y, 0.5)
    w.b.face('paint', [w.at(u - 0.12 + 0.2 * math.cos(k * math.tau / 10), y + 0.2 * math.sin(k * math.tau / 10), 0.5) for k in range(10)], '#5b5e60')


def brickwork(o, bay=4.2, sill=0.95, tall=1.75, n=3, band=CREAM, posts=None, visor=0.0, skip=(), shades='#a34a34', piers=True, wide=None):
    """Red brick between pale concrete bands, casements in every bay: both campuses and the hospital."""
    detail = o.detail
    for i, w in enumerate(o.walls):
        if w.length < 1.4:
            continue
        m = max(1, round((w.length - 0.6) / bay))
        step = (w.length - 0.6) / m
        for f in range(o.floors):
            y = f * o.rise
            w.slab('render', -0.1, w.length + 0.1, y + o.rise - 0.42, y + o.rise - 0.06, 0.13, band)
            if detail == 2:
                if w.length > 3:
                    w.quad('glass', 0.9, w.length - 0.9, y + sill, y + sill + tall, 0.05, GLASS)
                continue
            for k in range(m):
                u = 0.3 + (k + 0.5) * step
                if step < 1.9 or f == 0 and any(a - step / 2 < u < c + step / 2 for a, c in w.ways) or any(w is q and a < u < c and f < top for q, a, c, top in skip):
                    continue
                size = min(wide or 9, step - (0.75 if piers else 0.4))
                panes(w, u, y + sill, size, tall, detail, max(1, min(n, round(size / 0.8))), sill=band)
                if visor:
                    w.slab('render', u - size / 2 - 0.2, u + size / 2 + 0.2, y + sill + tall + 0.08, y + sill + tall + 0.2, visor, band)
                if detail == 0 and chance(i, k, f + w.a[0]) > 0.86:
                    cooler(w, u + size / 2 - 0.5, y + 0.5)
        if posts and detail < 2:
            for k in range(m + 1):
                u = min(w.length - 0.2, max(0.2, 0.3 + k * step))
                w.slab('render', u - 0.17, u + 0.17, 0, o.high, 0.16, posts)
        if detail == 0 and w.length > 9:
            # Rain pipes from the roof to the ground.
            for u in (0.42, w.length - 0.42):
                x, y, z = w.at(u, 0, 0.16)
                w.b.tube('paint', (x, y - 0.3, z), 0.055, 0.055, o.high + 0.2, 6, '#8b5a44', cap=False)


def porch(o, w, u0, u1, high, out, colour=WHITE, posts=2, thick=0.9, key=None, ink='#a3211c', letters=0.6, post='#e9e2cf', doors=True, steps=True):
    """A flat canopy on posts before a door, with steps, and a name along its edge."""
    b, detail, solid = o.b, o.detail, o.s.solid
    # Never over a drive: it comes out only as far as leaves the way clear, steps and all.
    reach = lambda d: min(clearance(w.at(u0 + (u1 - u0) * k / 6, 0, d)[::2], o.s.segments) for k in range(7))
    n = max(1, math.ceil((o.y - o.s.ground(*w.at((u0 + u1) / 2, 0, out + 0.6)[::2])) / 0.17))
    while out > 1.2 and reach(out + n * 0.32 + 0.3) < 0.5:
        out -= 0.2
    if reach(out + n * 0.32 + 0.3) < 0.2:
        # No room at all: a hood over the door.
        out, posts, steps = 0.6, 0, False
    w.slab('render', u0, u1, high, high + thick, out, colour)
    w.slab('render', u0 - 0.12, u1 + 0.12, high + thick, high + thick + 0.12, out + 0.12, '#ddd7c6')
    for k in range(posts):
        u = u0 + 0.7 + (u1 - u0 - 1.4) * k / max(1, posts - 1)
        x, y, z = w.at(u, 0, out - 0.55)
        g = o.s.ground(x, z) - 0.3
        b.box('render', (x, (g + y + high) / 2, z), (0.62, y + high - g, 0.62), post, w.yaw, skip=('bottom',))
        if detail == 0:
            solid.box('collision', (x, y + 1, z), (0.62, 4, 0.62), yaw=w.yaw)
    m = (u0 + u1) / 2
    if doors:
        a, c = max(u0 + 0.6, m - 4.4), min(u1 - 0.6, m + 4.4)
        w.quad('glass', a, c, 0.02, min(high - 0.25, 2.7), 0.09, GLASS)
        if detail == 0:
            n = max(2, round((c - a) / 1.1))
            for k in range(n + 1):
                x = min(c - 0.07, a + (c - a) * k / n)
                w.slab('metal', x, x + 0.07, 0.02, min(high - 0.25, 2.7), 0.14, '#b9bdc0', 0.08)
            w.slab('metal', a, c, 2.1, 2.18, 0.14, '#b9bdc0', 0.08)
    if steps:
        x, y, z = w.at(m, 0, out + 0.6)
        drop = y - (o.s.ground(x, z) + 0.02)
        n = max(1, math.ceil(drop / 0.17))
        w.slab('stone', u0 + 0.2, u1 - 0.2, -drop - 0.4, 0.0, out - 0.05, '#aaa498')
        for k in range(1, n):
            w.slab('stone', u0 + 0.2, u1 - 0.2, -drop - 0.4, -k * drop / n, out - 0.05 + k * 0.32, '#aaa498')
        if detail == 0:
            q = [w.at(u0 + 0.2, 0, 0), w.at(u1 - 0.2, 0, 0), w.at(u1 - 0.2, 0, out), w.at(u0 + 0.2, 0, out)]
            solid.face('collision', q[::-1])
            q = [w.at(u0 + 0.2, -drop - 0.1, out + n * 0.32 + 0.2), w.at(u1 - 0.2, -drop - 0.1, out + n * 0.32 + 0.2), w.at(u1 - 0.2, 0, out), w.at(u0 + 0.2, 0, out)]
            solid.face('collision', q)
    if key and detail < 2:
        w.write(key, m, high + (thick - letters) / 2, letters, out + 0.03, ink)


def board(w, u, y, wide, high, out, colour, keys, detail):
    """A sign standing off the wall with one or more lines: (key, size, ink), from the top down."""
    w.slab('paint', u - wide / 2, u + wide / 2, y, y + high, out, colour, out - 0.12)
    if detail == 2:
        return
    room = high / len(keys)
    for k, (key, size, ink) in enumerate(keys):
        # Never wider than the board.
        size = min(size, (wide - 0.5) * SIGNS[key]['h'] / SIGNS[key]['w'])
        w.write(key, u, y + high - (k + 0.5) * room - size / 2, size, out + 0.02, ink)


def standing(b, solid, ground, x, z, yaw, wide, high, colour, keys, detail, legs=1.1):
    """A name board on two posts, read from the side `yaw` looks to."""
    c, s = math.cos(yaw), math.sin(yaw)
    y = ground(x, z)
    w = Wall(b, (x - c * wide / 2, z + s * wide / 2), (x + c * wide / 2, z - s * wide / 2), y + legs)
    w.slab('paint', 0, w.length, 0, high, 0.06, colour, -0.06)
    w.b.face('paint', [w.at(w.length, 0, -0.06), w.at(0, 0, -0.06), w.at(0, high, -0.06), w.at(w.length, high, -0.06)], colour)
    for u in (0.3, w.length - 0.3):
        p = w.at(u, 0, 0)
        b.box('metal', (p[0], y + legs / 2 - 0.1, p[2]), (0.1, legs + 0.3, 0.1), '#5b6064', yaw)
    if detail == 0:
        solid.box('collision', (x, y + 1, z), (wide, 2.4, 0.16), yaw=yaw)
    if detail < 2:
        room = high / len(keys)
        for k, (key, size, ink) in enumerate(keys):
            w.write(key, w.length / 2, high - (k + 0.5) * room - size / 2, size, 0.09, ink)
            Wall(b, w.at(w.length, 0)[::2], w.a, w.y).write(key, w.length / 2, high - (k + 0.5) * room - size / 2, size, 0.09, ink)


def drive(b, line, half, ground, segments, detail, dashes=True, edge='#d8b23a'):
    """A campus road along the map's line: asphalt, a broken white middle and painted edges."""
    pts = []
    for a, c in zip(line, line[1:]):
        n = max(1, math.ceil(math.dist(a[:2], c[:2]) / (2.5, 4, 8)[detail]))
        pts += [tuple(a[i] + (c[i] - a[i]) * k / n for i in range(len(a))) for k in range(n)]
    pts.append(tuple(line[-1]))
    # A routed drive carries its own half width at every point.
    wide = [p[2] if len(p) > 2 else half for p in pts]
    pts = [p[:2] for p in pts]
    def side(i):
        a, c = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        l = math.dist(a, c) or 1
        return (-(c[1] - a[1]) / l, (c[0] - a[0]) / l)
    def strip(i, o0, o1, lift, mat, colour):
        """Between two offsets, each a share of half the width (-1 to 1) and metres on top of it."""
        p, q, n, m = pts[i], pts[i + 1], side(i), side(i + 1)
        at = lambda v, u, k, o: (v[0] + u[0] * (wide[k] * o[0] + o[1]), v[1] + u[1] * (wide[k] * o[0] + o[1]))
        f = [at(p, n, i, o1), at(q, m, i + 1, o1), at(q, m, i + 1, o0), at(p, n, i, o0)]
        room = [clearance(v, segments) for v in f]
        # The last pieces of tarmac slip under the road, whose drawn edge lies a little further out than
        # the map's, so that no grass is left between them.
        if min(room) > 0 or (mat == 'tarmac' and max(room) > -4):
            b.face(mat, [(x, ground(x, z) + (lift if k > 0 else -0.012), z) for (x, z), k in zip(f, room)], colour)
    for i in range(len(pts) - 1):
        strip(i, (-1, 0), (1, 0), 0.07, 'tarmac', '#ffffff')
        if detail < 2:
            for o in ((-1, 0.12), (1, -0.22)):
                strip(i, o, (o[0], o[1] + 0.1), 0.075, 'marking', edge)
            if dashes and i % 2 == 0 and wide[i] > 2.3:
                strip(i, (0, -0.06), (0, 0.06), 0.075, 'marking', '#eceae2')


def hedge(b, a, c, ground, detail, segments, high=0.85, tone='#3f6330', flowers_=False):
    """A clipped hedge between two points, with a line of marigolds at its foot."""
    n = max(1, round(math.dist(a, c) / 1.1))
    if detail == 2:
        return
    yaw, step = math.atan2(-(c[1] - a[1]), c[0] - a[0]), math.dist(a, c) / n + 0.02
    for k in range(n):
        x, z = [a[i] + (c[i] - a[i]) * (k + 0.5) / n for i in (0, 1)]
        if clearance((x, z), segments) < 0.7:
            continue
        y = ground(x, z)
        b.box('foliage', (x, y + high * 0.4 - 0.05, z), (step, high * 0.8, 0.62), tone, yaw, skip=('bottom',))
        b.box('foliage', (x, y + high * 0.86 - 0.05, z), (step, high * 0.2, 0.46), tone, yaw, skip=('bottom',))
        if detail == 1:
            continue
        cy, sy = math.cos(yaw), math.sin(yaw)
        for q in range(34):
            d, face = (chance(k, q) - 0.5) * step, q % 4
            o, h = (((chance(q, k, 2) - 0.5) * 0.5, high - 0.06) if face < 2 else ((0.31, -0.31)[face - 2], high * (0.2 + 0.75 * chance(q, k, 3))))
            out = (0, 1, 0) if face < 2 else (sy * (1 if o > 0 else -1), 0, cy * (1 if o > 0 else -1))
            sprig(b, (x + cy * d + sy * o, y + h, z - sy * d + cy * o), out, 0.13, k * 31 + q)
        if flowers_:
            flowers(b, x + sy * 0.62, y, z + cy * 0.62, 0.38, ('#f0a21c', '#e8761a', '#f3c23a'), 12, k)


def routed(line, plans, half, room=0.6, least=1.5):
    """A drive's line bent round the buildings it brushes: points with half a width each, never nearer than `room`."""
    pts = []
    for a, c in zip(line, line[1:]):
        n = max(1, math.ceil(math.dist(a, c) / 2.0))
        pts += [mix2(a, c, k / n) for k in range(n)]
    pts.append(tuple(line[-1]))
    walls = [(a, c) for p in plans for a, c in zip(p, p[1:] + p[:1])]
    def near(p):
        d = min((seg_distance(p, a, c) for a, c in walls), default=99)
        return -d if any(inside(p, q) for q in plans) else d
    for _ in range(30):
        moved = []
        for i, p in enumerate(pts):
            if 0 < i < len(pts) - 1:
                if near(p) < half + room:
                    p = max([p] + [(p[0] + 0.25 * math.cos(k * math.tau / 12), p[1] + 0.25 * math.sin(k * math.tau / 12)) for k in range(12)], key=lambda q: min(near(q), half + room) - 0.02 * math.dist(p, q))
                else:
                    m = mix2(pts[i - 1], pts[i + 1], 0.5)
                    q = mix2(p, m, 0.3)
                    p = q if near(q) >= half + room else p
            moved.append(p)
        pts = moved
    return [(*p, max(least, min(half, near(p) - room))) for p in pts]


def along(route):
    """The ground a routed drive covers, as short four-cornered pieces."""
    out = []
    for i in range(0, len(route) - 1, 2):
        p, q = route[i], route[min(len(route) - 1, i + 2)]
        l = math.dist(p[:2], q[:2])
        if l > 0.1:
            n = (-(q[1] - p[1]) / l, (q[0] - p[0]) / l)
            out.append([[round(v[0] + n[0] * o, 2), round(v[1] + n[1] * o, 2)] for v, o in ((p, -p[2] - 0.7), (q, -q[2] - 0.7), (q, q[2] + 0.7), (p, p[2] + 0.7))])
    return out


def gateway(s, at, along, wide, segments, detail, colour='brick', high=4.3, keys=None, tone=RED, panel='#1f5c46', iron='#23503f'):
    """Two stout piers with lamps, iron leaves standing open, a side door for walkers, and the name on a board over the way."""
    b, ground, solid = s.b, s.ground, s.solid
    l = math.hypot(*along)
    e = (along[0] / l, along[1] / l)
    n, yaw = (-e[1], e[0]), math.atan2(-e[1], e[0])
    tops = []
    for side in (-1, 1):
        x, z = at[0] + e[0] * side * (wide / 2 + 0.6), at[1] + e[1] * side * (wide / 2 + 0.6)
        y = ground(x, z)
        tops.append(y)
        b.box(colour, (x, y + high / 2 - 0.2, z), (1.15, high + 0.4, 1.15), tone, yaw, skip=('bottom',))
        for h, more in ((0.25, 0.3), (1.6, 0.14), (high - 0.7, 0.14), (high, 0.35)):
            b.box('render', (x, y + h, z), (1.15 + more, 0.2, 1.15 + more), CREAM, yaw)
        if detail < 2:
            b.tube('lamp', (x, y + high + 0.1, z), 0.16, 0.24, 0.42, 8, '#f4ecd2')
            # A leaf of the gate, folded back along the drive.
            bars = 12 if detail == 0 else 5
            inner = (x - e[0] * side * 0.65, z - e[1] * side * 0.65)
            for k in range(bars):
                f = 0.7 + k * (wide / 2 - 0.4) / bars
                q = (inner[0] + n[0] * f, inner[1] + n[1] * f)
                b.box('metal', (q[0], ground(*q) + 1.3, q[1]), (0.05, 2.3 + 0.3 * math.sin(k * math.pi / bars), 0.05), iron, yaw)
            for h in (0.3, 1.2, 2.2):
                q = (inner[0] + n[0] * (wide / 4 + 0.6), inner[1] + n[1] * (wide / 4 + 0.6))
                b.box('metal', (q[0], ground(*q) + h, q[1]), (0.06, 0.08, wide / 2 - 0.2), iron, yaw)
        if detail == 0:
            solid.box('collision', (x, y + 1.6, z), (1.15, 4.0, 1.15), yaw=yaw)
    if keys:
        y = max(tops) + high + 0.35
        a, c = [(at[0] + e[0] * side * (wide / 2 + 1.3), at[1] + e[1] * side * (wide / 2 + 1.3)) for side in (-1, 1)]
        for w in (Wall(b, a, c, y), Wall(b, c, a, y)):
            w.slab('render', -0.1, w.length + 0.1, 1.7, 1.9, 0.3, CREAM, 0)
            w.slab('render', -0.1, w.length + 0.1, -0.2, 0, 0.3, CREAM, 0)
            board(w, w.length / 2, 0, w.length, 1.7, 0.2, panel, [(keys[0], 0.72, '#ffffff'), (keys[1], 0.46, '#f3d34a')], detail)


def compound(s, ring, segments, gates, avoid, detail, high=1.8, mat='brick', colour=RED, cap=CREAM, rail=None, limit=None, draw=True):
    """A campus wall all the way round: it draws back from the public roads to leave their footpaths,
    stops at houses that stand on the line, and opens only at the gates (x, z, half the opening)."""
    b, solid, ground = s.b, s.solid, s.ground
    ring = [tuple(q) for q in ring]
    ring = ring[:-1] if math.dist(ring[0], ring[-1]) < 0.05 else ring
    keep = lambda p, more=0.0: min((seg_distance(p, a, c) - h - (2.5 if h >= 3 else 1.0) - more for a, c, h in segments), default=9)
    pts = []
    for a, c in zip(ring, ring[1:] + ring[:1]):
        n = max(1, math.ceil(math.dist(a, c) / 3.0))
        pts += [mix2(a, c, k / n) for k in range(n)]
    def settle(p):
        if keep(p) >= 0:
            return p
        for r in [k * 0.4 for k in range(1, 28)]:
            for k in range(16):
                q = (p[0] + r * math.cos(k * math.tau / 16), p[1] + r * math.sin(k * math.tau / 16))
                if keep(q) >= 0 and inside(q, ring):
                    return q
        return None
    pts = [settle(p) for p in pts]
    runs = []
    for p, q in zip(pts, pts[1:] + pts[:1]):
        if p and q and 0.4 < math.dist(p, q) < 9 and (not limit or limit(p) and limit(q)):
            # Cut at a gate, a crossing lane or a house, to within a hand's breadth.
            n = max(1, round(math.dist(p, q) / 0.5))
            good = []
            for k in range(n + 1):
                m = mix2(p, q, k / n)
                good.append(clearance(m, segments) > 0.9 and not any(math.dist(m, g[:2]) < g[2] for g in gates) and not any(inside(m, a) for a in avoid))
            k = 0
            while k < n:
                if good[k] and good[k + 1]:
                    j = k
                    while j < n and good[j + 1]:
                        j += 1
                    if (j - k) / n * math.dist(p, q) > 0.45:
                        runs.append((mix2(p, q, k / n), mix2(p, q, j / n)))
                    k = j
                k += 1
    for p, q in runs if draw else ():
        m, l, yaw = mix2(p, q, 0.5), math.dist(p, q), math.atan2(-(q[1] - p[1]), q[0] - p[0])
        low, top = min(ground(*p), ground(*q)) - 0.35, max(ground(*p), ground(*q)) + high
        near_gate = rail and any(math.dist(m, g[:2]) < 26 for g in gates)
        body = top - (0.75 if near_gate else 0)
        b.box(mat, (m[0], (low + body) / 2, m[1]), (l + 0.05, body - low, 0.24), colour, yaw, skip=('bottom',))
        if detail < 2:
            b.box('render', (m[0], body + 0.06, m[1]), (l + 0.05, 0.12, 0.4), cap, yaw)
        if detail == 0:
            b.box(mat, (p[0], (low + top) / 2 + 0.12, p[1]), (0.42, top - low + 0.24, 0.42), colour, yaw, skip=('bottom',))
            b.box('render', (p[0], top + 0.28, p[1]), (0.54, 0.1, 0.54), cap, yaw)
            if near_gate:
                k = max(2, round(l / 0.24))
                for i in range(k):
                    r = mix2(p, q, (i + 0.5) / k)
                    b.box('metal', (r[0], body + 0.42, r[1]), (0.035, 0.7, 0.035), rail, yaw, skip=('bottom',))
                b.box('metal', (m[0], body + 0.68, m[1]), (l, 0.05, 0.05), rail, yaw)
        solid.box('collision', (m[0], (low + top) / 2, m[1]), (l + 0.1, top - low, 0.4), yaw=yaw) if detail == 0 else None
    return runs


def painted(s, runs, at, key, size, ink, detail, mat='render', back='#f1e6c4', most=9.0):
    """The campus's name lettered on the wall beside its gate, on the straightest stretch near `at`."""
    if detail == 2 or not runs:
        return
    wide = min(most, SIGNS[key]['w'] / SIGNS[key]['h'] * size + 0.8)
    best = None
    for i in range(len(runs)):
        j, p = i, runs[i][0]
        while j + 1 < len(runs) and math.dist(runs[j][1], runs[j + 1][0]) < 0.1 and math.dist(p, runs[j][1]) < wide:
            j += 1
        q = runs[j][1]
        bend = max(seg_distance(r[1], p, q) for r in runs[i:j + 1])
        if math.dist(p, q) >= wide * 0.98 and bend < 0.12:
            d = math.dist(mix2(p, q, 0.5), at)
            if best is None or d < best[0]:
                best = (d, p, q)
    if not best or best[0] > 30:
        return
    _, p, q = best
    runs[:] = [r for r in runs if seg_distance(mix2(*r, 0.5), p, q) > 0.6]
    m = mix2(p, q, 0.5)
    y = s.ground(*m) + 0.42
    for w in (Wall(s.b, p, q, y), Wall(s.b, q, p, y)):
        board(w, w.length / 2, 0, wide, size + 0.35, 0.34, back, [(key, size, ink)], detail)


def minors(site):
    """The site's other mapped buildings: sheds, stores, small offices. (id, outline, floors)"""
    own = [ring(site, i)['p'][:-1] for i in BUILDINGS[site][1]]
    yard = grounds(site)
    out = []
    for o in PLAN[site]:
        if o['kind'] != 'area' or 'building' not in o['tags'] or o['id'] in BUILDINGS[site][1]:
            continue
        p = o['p'][:-1]
        m = middle(p)
        if m[0] > (-4300 if m[1] < 900 else -4470) and site == 'pulchowk' or not any(inside(m, g) for g in yard) or any(inside(m, q) or inside(middle(q), p) for q in own):
            continue
        area = abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(p, p[1:] + p[:1]))) / 2
        if area > 12:
            out.append((o['id'], p, 1 if area < 110 or 'parking' in str(o['tags']) else 2))
    return out


def rest(s, site, segments, mat, colour, band):
    """Those buildings, plainly."""
    for ident, p, floors in minors(site):
        o = Block(s, off_road(p, segments), floors, 3.1, mat, colour)
        # Simple windows: there are many of these, and they stand at the back.
        brickwork(o, 4.6, 0.9, 1.4, 1 if site == 'pulchowk' else 2, band=band, piers=False, wide=1.7)
        o.parapet(0.5, mat, colour, band, 0.4, band)
        o.roof(ident % 67, 1, floors - 1, cabin=False)


# ---------------------------------------------------------------- Teaching Hospital, Maharajgunj
TEACH, TEACH_TURN = (-3439, -5016), math.atan2(25, 70)


def teaching(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, TEACH, TEACH_TURN, detail)
    segments = world.near((-3620, -5190, -3330, -4980), 20)
    s.segments = segments
    main = ring('teaching', 2421673)
    plan = [tuple(q) for q in main['p'][:-1]]
    # A service lane really goes in under two of its wings, to the courts.
    lanes = [(tuple(a), tuple(c), 1.9) for a, c, *_ in segments if any(inside(mix2(a, c, k / 120), plan) for k in range(121))]
    o = Block(s, plan, 2, 3.5, holes=main['holes'], colour=ORANGE, lanes=lanes)
    tunnel(o, lanes)
    front = o.facing(*s.p(-38, 40), 40)
    brickwork(o, 4.4, 1.0, 1.55, 4, band='#d9cdb6', skip=[(front, 20, 56, 1)], piers=True)
    o.parapet(0.85, colour=ORANGE, coping='#cfc6b2')
    # Wards that the survey shows a floor or two higher: laid out in the building's own directions.
    for u0, u1, v0, v1, floors, seed in ((-74.2, -1, -17, -1, 1, 1), (10, 26, -85, -29.5, 1, 2), (27.8, 47, -50, -29.5, 1, 9), (-50.4, -44, -111, -41, 1, 3), (13, 25, -131, -97, 2, 4), (-90, -34, -140, -127, 1, 5), (-29, 4, -147, -132, 2, 6), (-96, -58, -79.5, -65, 1, 7)):
        up = Block(s, [s.p(u0, v1), s.p(u1, v1), s.p(u1, v0), s.p(u0, v0)], floors, 3.5, colour=ORANGE, base=o.y + o.high, hard=False)
        brickwork(up, 4.4, 1.0, 1.55, 4, band='#d9cdb6')
        up.parapet(0.8, colour=ORANGE, coping='#cfc6b2')
        up.roof(seed, 2, 1, cabin=seed % 2 == 0)
    o.roof(11, 7, 5)
    # The great porch: a cream canopy with the hospital's name in red, the blue board over it.
    m = 38
    porch(o, front, m - 14, m + 14, 3.55, 6.5, '#f3e7cf', 4, 1.35, 'teaching', '#b3271f', 0.82)
    board(front, m, 6.6, 9.6, 2.9, 1.2, '#dfe4f2', [('teachingEn', 0.72, '#1d3591'), ('teaching', 0.46, '#1d3591')], detail)
    # Emergency, at the front's west end.
    porch(o, front, 6, 15, 3.0, 3.6, '#f3e7cf', 2, 0.75, 'emergency', '#c4161c', 0.5)
    # The forecourt: slate paving, brick planters with hedges, lamps.
    for i in range(18):
        for j in range(7):
            q = [s.p(-74 + i * 4.2 + a, 8 + j * 3.6 + c) for a, c in ((0, 3.6), (4.2, 3.6), (4.2, 0), (0, 0))]
            if all(clearance(p, segments) > 0.5 for p in q) and not any(inside(p, plan) for p in q):
                b.face('stone', [(x, ground(x, z) + 0.1, z) for x, z in q], ('#9a9c9a', '#8d908f', '#a4a5a0')[(i * 7 + j * 3) % 3])
    for u0, u1, v in ((-70, -58, 13), (-54, -47, 13), (-28, -18, 13), (-70, -54, 26), (-24, -8, 26)):
        a, c = s.p(u0, v), s.p(u1, v)
        if min(clearance(mix2(a, c, k / 8), segments) for k in range(9)) < 1.8:
            continue
        x, z = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        y = ground(x, z)
        b.box('brick', (x, y + 0.15, z), (u1 - u0, 0.9, 2.0), RED, -TEACH_TURN, skip=('bottom',))
        b.box('stone', (x, y + 0.63, z), (u1 - u0 + 0.12, 0.08, 2.12), '#b0a89a', -TEACH_TURN)
        up = lambda px, pz: ground(px, pz) + 0.55
        hedge(b, a, c, up, detail, segments, 0.7, flowers_=True)
        if detail == 0:
            solid.box('collision', (x, y + 0.2, z), (u1 - u0, 1.0, 2.0), yaw=-TEACH_TURN)
            tree(s, lists, *s.p((u0 + u1) / 2, v + 3.4), 1.25)
    if detail < 2:
        for u in (-62, -40, -14):
            x, z = s.p(u, 19)
            if clearance((x, z), segments) > 1:
                y = ground(x, z)
                b.tube('metal', (x, y, z), 0.07, 0.05, 4.2, 6, '#c9ccd0')
                b.blob('lamp', (x, y + 4.4, z), 0.26, '#f6f1e0', squash=1.0)
    # The tall new block, the cardiac centre and the medical campus.
    t = Block(s, off_road(ring('teaching', 649366172)['p'][:-1], segments), 7, 3.5, 'render', '#efe9dc')
    brickwork(t, 3.6, 0.9, 1.8, 3, band='#b75c42', posts='#e4dccb')
    t.parapet(1.0, 'render', '#efe9dc', '#b75c42', 0.5, '#efe9dc')
    t.roof(21, 3, 2)
    h = Block(s, off_road(ring('teaching', 181427346)['p'][:-1], segments), 5, 3.4, 'render', '#ece6d8')
    w = h.facing(-3540, -5046, 8)
    brickwork(h, 3.8, 0.9, 1.7, 3, band='#b75c42', visor=0.5, skip=[(w, w.length / 2 - 4, w.length / 2 + 4, 1)])
    h.parapet(1.0, 'render', '#ece6d8', '#b75c42')
    h.roof(22, 3, 2)
    porch(h, w, w.length / 2 - 4, w.length / 2 + 4, 3.0, 3.0, WHITE, 2, 0.8, None)
    board(w, w.length / 2, 4.1, 8.5, 0.9, 0.3, '#ffffff', [('manmohan', 0.36, '#1d3591')], detail)
    c = Block(s, off_road(ring('teaching', 181561299)['p'][:-1], segments), 3, 3.1, colour=ORANGE)
    brickwork(c, 4.0, 0.9, 1.5, 3)
    c.parapet(0.7, colour=ORANGE, eave=0.7)
    c.roof(23, 3, 3)
    for ident, floors, rise in ((908433742, 1, 4.6), (649366168, 2, 2.9)):
        q = Block(s, off_road(ring('teaching', ident)['p'][:-1], segments), floors, rise, colour=ORANGE)
        brickwork(q, 4.0, 0.9, 1.5, 3)
        q.parapet(0.7, colour=ORANGE)
        q.roof(ident % 97, 1, 1, cabin=False)
    # Trees in the courts.
    if detail == 0:
        for u, v in ((-30, -72), (-24, -80), (33, -88), (50, -88), (-36, -30), (-20, -30), (-8, -30), (-84, 9), (4, 8), (14, 8)):
            p = s.p(u, v)
            if clearance(p, segments) > 2 and not inside(p, plan):
                tree(s, lists, *p, 1.2)
    p = s.p(-38, 22)
    if clearance(p, segments) > 1:
        flag(b, *p, ground(*p), 11, detail)
    rest(s, 'teaching', segments, 'brick', ORANGE, '#d9cdb6')
    clinic.enclose(s, 'teaching', segments, detail, lists)
    return b


# ---------------------------------------------------------------- Norvic International Hospital, Thapathali
NORVIC_GREEN, NORVIC_CREAM = '#2f8a4c', '#ece8c9'


def curtain(w, u0, u1, y0, y1, detail, out=0.12, cell=(1.25, 1.75), bars='#8fa3ad', tint=GLASS):
    """A glass front: panes in a fine grid of bars."""
    if detail == 2:
        w.quad('glass', u0, u1, y0, y1, out, tint)
        return
    n, m = max(1, round((u1 - u0) / cell[0])), max(1, round((y1 - y0) / cell[1]))
    for i in range(n):
        for j in range(m):
            a, c, d, e = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n, y0 + (y1 - y0) * j / m, y0 + (y1 - y0) * (j + 1) / m
            w.quad(pane(w, a, d, i), a, c, d, e, out, tint)
    for k in range(0, n + 1, 1 if detail == 0 else 2):
        x = min(u1 - 0.06, u0 + (u1 - u0) * k / n)
        w.slab('metal', x, x + 0.06, y0, y1, out + 0.07, bars, out)
    for k in range(m + 1):
        h = min(y1 - 0.06, y0 + (y1 - y0) * k / m)
        w.quad('metal', u0, u1, h, h + 0.06, out + 0.03, bars)


def fins(w, u0, u1, y0, y1, detail, seed):
    """The green towers of the new front: tall green panels, dark joints, pale squares set at odds."""
    w.quad('paint', u0, u1, y0, y1, 0.06, '#1d5a35')
    if detail == 2:
        return
    n = max(3, round((u1 - u0) / 0.95))
    for k in range(n):
        a, c = u0 + (u1 - u0) * (k + 0.1) / n, u0 + (u1 - u0) * (k + 0.9) / n
        w.slab('paint', a, c, y0 + 0.1, y1 - 0.1, 0.16, (NORVIC_GREEN, '#3a9a58', '#277a42')[k % 3], 0.06)
    for k in range(int((y1 - y0) / 2.6)):
        u = u0 + (u1 - u0) * (0.2 + 0.6 * chance(seed, k))
        w.slab('render', u - 0.8, u + 0.8, y0 + 1.0 + k * 2.6, y0 + 2.6 + k * 2.6, 0.32, NORVIC_CREAM, 0.1)


def norvic(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4509, 5), math.atan2(21, 28), detail)
    segments = world.near((-4600, -80, -4440, 90), 20)
    s.segments = segments
    # The old building behind, with the lift tower the survey shows highest.
    main = Block(s, off_road(ring('norvic', 904960933)['p'][:-1], segments), 4, 3.3, 'render', '#e9e7dc')
    front = main.facing(-4560, 60, 20)
    L = front.length
    for w in main.walls:
        if w is front:
            continue
        o = max(1, round((w.length - 0.8) / 3.4))
        for f in range(4):
            w.slab('render', -0.1, w.length + 0.1, f * 3.3 + 2.95, f * 3.3 + 3.25, 0.14, NORVIC_CREAM)
            for k in range(o):
                if w.length > 2.4:
                    panes(w, 0.4 + (w.length - 0.8) * (k + 0.5) / o, f * 3.3 + 0.9, min(2.3, w.length / o - 0.6), 1.6, detail, 2, frame='#c8ccd0')
                    if detail == 0 and chance(k, f, w.length) > 0.7:
                        cooler(w, 0.4 + (w.length - 0.8) * (k + 0.5) / o, f * 3.3 + 0.5)
    # The street front: a glass hall between green towers, white frames, a blue glass storey on top.
    fins(front, 0.2, 6.2, 0.2, 13.2, detail, 3)
    fins(front, L - 6.2, L - 0.2, 0.2, 13.2, detail, 8)
    for a, c in ((-0.2, 0.25), (6.1, 6.6), (L - 6.6, L - 6.1), (L - 0.25, L + 0.2)):
        front.slab('render', a, c, 0, 13.6, 0.55, WHITE)
    curtain(front, 6.6, L - 6.6, 4.4, 13.0, detail)
    for f in (4.3, 7.4, 10.4):
        front.slab('render', 6.6, L - 6.6, f, f + 0.35, 0.6, WHITE)
    if detail < 2:
        n = max(3, round((L - 13.2) / 1.9))
        for k in range(1, n):
            u = 6.6 + (L - 13.2) * k / n
            front.slab('render', u - 0.13, u + 0.13, 4.6, 10.5, 0.45, WHITE)
    front.quad('paint', 6.6, L - 6.6, 10.75, 13.0, 0.24, '#4a3a30') if detail == 2 else curtain(front, 6.6, L - 6.6, 10.75, 13.0, detail, 0.24, (0.6, 1.1), '#5b463a')
    main.parapet(0.7, 'render', WHITE, NORVIC_CREAM)
    top = Block(s, [front.at(u, 0, -d)[::2] for u, d in ((2, 1), (L - 2, 1), (L - 2, 14), (2, 14))], 1, 3.2, 'glass', GLASS, base=main.y + main.high, hard=False)
    for w in top.walls:
        curtain(w, 0, w.length, 0, 3.2, detail, 0.06, (1.6, 1.6), '#2d5f8c')
        w.slab('render', -0.5, w.length + 0.5, 3.2, 3.45, 0.55, WHITE)
    main.roof(31, 4, 3)
    # The pharmacy's cream doorway with the name, and the long white canopy with the lights under it.
    porch(main, front, 7.0, L - 6.8, 3.5, 5.4, WHITE, 3, 1.0, 'norvic', '#2b2f86', 0.6)
    front.slab('render', L - 12.6, L - 11.6, 0, 6.6, 0.95, NORVIC_CREAM)
    if detail < 2:
        board(front, L - 9.2, 4.9, 3.4, 2.6, 0.95, '#23307c', [('norvicShort', 0.7, '#ffffff')], detail)
        front.write('pharmacy', 11.5, 2.85, 0.42, 0.3, '#1f7a3f')
        front.write('emergency', L - 9, 2.85, 0.42, 0.3, '#d5201e')
        for k in range(8 if detail == 0 else 4):
            x, y, z = front.at(8.4 + (L - 16.6) * k / (7 if detail == 0 else 3), 3.42, 3.2)
            b.box('lamp', (x, y, z), (0.42, 0.08, 0.42), '#fff3d4', front.yaw)
    # The higher block at the back, its tower with NORVIC on top.
    back = Block(s, off_road(ring('norvic', 904960932)['p'][:-1], segments), 5, 3.4, 'render', '#e6e4d8')
    brickwork(back, 3.3, 0.9, 1.65, 2, band=NORVIC_CREAM, visor=0.35, piers=False, wide=2.0)
    back.parapet(0.8, 'render', '#e6e4d8', NORVIC_GREEN)
    back.roof(32, 3, 2, cabin=False)
    c = (-4517.5, -38.6)
    p = [(c[0] + dx * 0.62 * 1.0 - dz * 0.78, c[1] + dx * 0.78 + dz * 0.62) for dx, dz in ((-3.6, 3.4), (3.6, 3.4), (3.6, -3.4), (-3.6, -3.4))]
    lift = Block(s, p, 2, 3.6, 'render', WHITE, base=back.y + back.high, hard=False)
    for w in lift.walls:
        fins(w, 0.3, 1.9, 0.2, 7.0, detail, 5)
        w.slab('render', -0.6, w.length + 0.6, 7.2, 7.5, 0.6, WHITE)
        board(w, w.length / 2 + 0.9, 4.2, 3.6, 1.7, 0.2, '#ffffff', [('norvicShort', 0.62, '#2b2f86')], detail)
    b.tube('metal', (c[0], lift.y + 7.4, c[1]), 0.07, 0.03, 5, 6, '#c9ccd0')
    # Smaller blocks: diagnostics, the clinic, the water plant beside the road.
    for ident, floors, rise in ((904960934, 1, 3.6), (228485096, 2, 3.6), (228485095, 1, 3.4), (904960925, 1, 3.4), (904960926, 2, 3.2), (904960930, 1, 3.2), (904960931, 1, 3.2), (904960937, 1, 3.0)):
        q = Block(s, off_road(ring('norvic', ident)['p'][:-1], segments), floors, rise, 'render', '#efdcd8')
        for w in q.walls:
            w.slab('render', -0.1, w.length + 0.1, q.high - 0.75, q.high - 0.1, 0.12, '#4fae6e')
            w.quad('render', 0, w.length, 0, 0.8, 0.03, '#a9c9d6')
            for f in range(floors):
                n = max(1, round(w.length / 4.4))
                for k in range(n):
                    if w.length > 3:
                        panes(w, w.length * (k + 0.5) / n, f * rise + 1.0, min(3.2, w.length / n - 0.9), 1.15, detail, 2, frame='#4b5054')
        q.parapet(0.6, 'render', '#d9d5c8', '#e9e7dc')
        q.roof(ident % 89, 1, 1, cabin=False)
    # The car park's marked bays and a line of palms in pots before the pharmacy.
    if detail == 0:
        for k in range(9):
            x, y, z = front.at(8 + k * (L - 16) / 8, 0, 8.6)
            if clearance((x, z), segments) > 0.8 and not 11 < 8 + k * (L - 16) / 8 < 17:
                y = ground(x, z)
                b.tube('render', (x, y, z), 0.24, 0.34, 0.5, 8, '#e9e4d6')
                for q in range(9):
                    a = q * math.tau / 9
                    e, t = (math.cos(a), math.sin(a)), (-math.sin(a) * 0.09, math.cos(a) * 0.09)
                    f = [(x, y + 0.6, z), (x + e[0] * 0.45 + t[0], y + 1.35, z + e[1] * 0.45 + t[1]), (x + e[0] * 0.95, y + 1.2, z + e[1] * 0.95), (x + e[0] * 0.45 - t[0], y + 1.35, z + e[1] * 0.45 - t[1])]
                    b.face('foliage', f, ('#4b7a35', '#3f6a2e')[q % 2])
    lot = [tuple(q) for q in ring('norvic', 172495780)['p'][:-1]]
    for i in range(12):
        for j in range(16):
            q = [(-4518 + (i + a) * 3.2, 10 + (j + d) * 3.2) for a, d in ((0, 1), (1, 1), (1, 0), (0, 0))]
            if all(inside(p, lot) and clearance(p, segments) > 0.3 for p in q):
                b.face('tarmac', [(x, ground(x, z) + 0.08, z) for x, z in q], '#ffffff')
    rest(s, 'norvic', segments, 'render', '#ece9de', '#4fae6e')
    clinic.enclose(s, 'norvic', segments, detail, lists)
    return b


# ---------------------------------------------------------------- Grande International Hospital, Dhapasi
def grande(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-3922, -6938), 0.0, detail)
    segments = world.near((-4060, -7020, -3780, -6890), 20)
    s.segments = segments
    out = ring('grande', 1486897996)
    # The lower floors fill the whole outline: five of them, white and pale yellow.
    podium = Block(s, off_road(out['p'][:-1], segments), 4, 4.0, 'render', '#efece2')
    base, foot = podium.y, podium.high
    front = min((w for w in podium.walls if w.length > 20 and w.n[0] > 0.9), key=lambda w: -w.at(0, 0)[0])
    for w in podium.walls:
        for f in range(4):
            y = f * 4.0
            w.slab('render', -0.12, w.length + 0.12, y + 3.55, y + 3.95, 0.22, '#e8d489' if f % 2 else WHITE)
            if w is front or w.length < 2.5:
                continue
            n = max(1, round(w.length / 4.2))
            for k in range(n):
                panes(w, w.length * (k + 0.5) / n, y + 1.0, min(3.0, w.length / n - 0.9), 1.9, detail, 3, frame='#d9dcdd')
    podium.parapet(1.0, 'render', '#efece2', '#e8d489')
    podium.roof(41, 4, 3, cabin=False)
    # The front of the lobby block: glass in two tall yellow bays, dark strips between, the name, a deep porch.
    L = front.length
    for a, c in ((0.8, 6.2), (L - 6.2, L - 0.8)):
        front.slab('render', a - 0.5, c + 0.5, 0, 15.4, 0.75, '#e6d078')
        curtain(front, a + 0.5, c - 0.5, 0.6, 14.6, detail, 0.78, (1.1, 1.5))
        if detail == 0:
            for k in range(8):
                front.quad('render', a - 0.5, a + 0.45, 1.2 + k * 1.8, 1.24 + k * 1.8, 0.77, '#b8a251')
                front.quad('render', c - 0.45, c + 0.5, 1.2 + k * 1.8, 1.24 + k * 1.8, 0.77, '#b8a251')
    for y in (9.4, 13.0):
        for k in range(4):
            a = 7.4 + (L - 14.8) * k / 4
            curtain(front, a + 0.2, a + (L - 14.8) / 4 - 0.2, y, y + 1.6, detail, 0.12, (1.2, 1.6))
    porch(podium, front, 6.9, L - 6.9, 4.4, 9.0, '#f3efe4', 3, 3.0, None)
    if detail < 2:
        front.write('grande', L / 2 + 0.8, 5.95, 0.95, 9.03, '#1c7a4a')
        front.write('grandeEn', L / 2 + 0.8, 5.35, 0.36, 9.03, '#1c7a4a')
        for sgn in (-1, 1):
            curtain(front, L / 2 + sgn * 5.6 - 1.4, L / 2 + sgn * 5.6 + 1.4, 5.0, 6.8, detail, 9.02, (1.4, 0.9)) if L > 27 else None
    # The tower: thirteen floors in all on the outline's long spine, red strips between white bays.
    x0, x1, z0, z1 = -3941.5, -3922.6, -6969, -6907.5
    floors, rise = 9, 3.9
    tower = Block(s, [(x0, z1), (x1, z1), (x1, z0), (x0, z0)], floors, rise, 'render', WHITE, base=base + foot, hard=False)
    for w in tower.walls:
        long = w.length > 40
        core = (w.length / 2 - 5.2, w.length / 2 + 5.2) if long else (w.length / 2 - 2.2, w.length / 2 + 2.2)
        halves = ((0.9, core[0] - 0.5), (core[1] + 0.5, w.length - 0.9))
        for f in range(floors):
            y = f * rise
            high = f >= 7
            for h, (a, c) in enumerate(halves):
                n = 8 if long else 2
                step = (c - a) / n
                for k in range(n):
                    u = a + (k + 0.5) * step
                    edge = k == (0 if h == 0 else n - 1)
                    red = long and not edge and (k % 3 == 1) and not high
                    if red:
                        w.slab('paint', u - step * 0.38, u + step * 0.38, y, y + rise, 0.24, '#c8202a')
                        if detail < 2:
                            panes(w, u, y + 1.1, step * 0.5, 1.3, detail, 1, frame='#e9e6de', out=0.27)
                        continue
                    if high:
                        w.slab('render', u - step * 0.45, u + step * 0.45, y + 0.2, y + 3.4, 0.12, '#e9c37e' if k % 2 else WHITE)
                    if edge and long:
                        w.quad('glass', u - step * 0.4, u + step * 0.4, y + 0.6, y + 2.9, 0.14, GLASS)
                        w.slab('paint', u - step * 0.45, u + step * 0.45, y + 2.9, y + rise + 0.4, 0.17, '#3565b8')
                        continue
                    panes(w, u, y + 1.0, step * 0.66, 1.75, detail, 2, frame='#dfe2e3', out=0.15 if high else 0.05)
            w.slab('render', -0.1, w.length + 0.1, y + rise - 0.3, y + rise, 0.1 if f not in (6, 8) else 0.75, WHITE)
        # The blue glass spine up the middle, carried above the roof with the name.
        w.slab('render', core[0] - 0.5, core[1] + 0.5, 0, floors * rise + (5.6 if long else 1), 0.7, WHITE)
        a, c = core
        curtain(w, a + 0.6, (a + c) / 2 + 0.9 if long else c - 0.6, 0.6, floors * rise - 0.6, detail, 0.73, (1.5, 1.95), '#e6eaee')
        if long:
            if detail < 2:
                for f in range(floors):
                    w.slab('paint', a + 0.6, (a + c) / 2 + 0.9, f * rise + 2.9, f * rise + 3.7, 0.84, '#2f5fb0', 0.7)
                w.write('grande', w.length / 2 + 0.6, floors * rise + 2.9, 1.15, 0.74, '#1c7a4a')
                w.write('grandeEn', w.length / 2 + 0.6, floors * rise + 2.1, 0.46, 0.74, '#1c7a4a')
    tower.parapet(1.2, 'render', WHITE, '#e9e6de')
    tower.roof(42, 3, 0, cabin=False)
    # The helipad: a steel deck over the roof on slanted struts, green with a white H.
    m = ((x0 + x1) / 2, (z0 + z1) / 2 - 1)
    y = tower.y + tower.high + 6.2
    n = 16
    b.box('render', (m[0], tower.y + tower.high + 2.8, m[1]), (9, 5.6, 9), WHITE, 0, skip=('bottom',))
    for k in range(n):
        a = k * math.tau / n
        p, q = (m[0] + 4.4 * math.cos(a), m[1] + 4.4 * math.sin(a)), (m[0] + 9.6 * math.cos(a), m[1] + 9.6 * math.sin(a))
        t = (-math.sin(a) * 0.09, math.cos(a) * 0.09)
        if detail < 2:
            f = [(p[0] - t[0], y - 3.8, p[1] - t[1]), (p[0] + t[0], y - 3.8, p[1] + t[1]), (q[0] + t[0], y - 0.2, q[1] + t[1]), (q[0] - t[0], y - 0.2, q[1] - t[1])]
            b.face('metal', f, '#a7522f')
            b.face('metal', f[::-1], '#a7522f')
    disc = lambda r, h: [(m[0] + r * math.cos(-k * math.tau / 24), h, m[1] + r * math.sin(-k * math.tau / 24)) for k in range(24)]
    lathe(b, 'metal', *m, [(9.4, y - 0.25), (10.6, y - 0.1), (10.6, y)], 24, '#8a4a2c')
    b.face('paint', disc(10.6, y), '#4f7a52')
    b.face('metal', disc(10.6, y - 0.1)[::-1], '#6b3a24')
    if detail < 2:
        for r0, r1, col in ((8.9, 9.4, '#d8842c'), (6.4, 6.8, '#f0eee6')):
            for k in range(24):
                f = [(m[0] + r * math.cos(-j * math.tau / 24), y + 0.03, m[1] + r * math.sin(-j * math.tau / 24)) for r, j in ((r1, k), (r1, k + 1), (r0, k + 1), (r0, k))]
                b.face('paint', f, col)
        for dx, dz, w_, d_ in ((-1.7, 0, 0.9, 5.4), (1.7, 0, 0.9, 5.4), (0, 0, 2.6, 0.9)):
            b.box('paint', (m[0] + dx, y + 0.03, m[1] + dz), (w_, 0.03, d_), '#f0eee6', skip=('bottom',))
    # Low blocks by the car park, its trees, the round bed before the porch, flags.
    for ident in (340743119, 340743120, 343868563, 343869262):
        q = Block(s, off_road(ring('grande', ident)['p'][:-1], segments), 1, 3.8, 'render', '#efece2')
        brickwork(q, 4.0, 0.9, 1.6, 3, band='#e8d489')
        q.parapet(0.6, 'render', '#efece2', '#c8202a')
        q.roof(ident % 83, 1, 1, cabin=False)
    park = [tuple(q) for q in ring('grande', 975541696)['p'][:-1]]
    size = (4.0, 6.0, 10.0)[detail]
    for i in range(int(75 / size)):
        for j in range(int(66 / size)):
            q = [(-3886 + (i + a) * size, -6975 + (j + d) * size) for a, d in ((0, 1), (1, 1), (1, 0), (0, 0))]
            if all(inside(p, park) and clearance(p, segments) > 0.2 for p in q):
                b.face('tarmac', [(x, ground(x, z) + 0.08, z) for x, z in q], '#ffffff')
    if detail < 2:
        for k in range(17):
            for z in (-6964, -6952.5, -6938, -6926.5):
                x = -3878 + k * 2.7
                f = [(x, z + 4.6), (x + 0.12, z + 4.6), (x + 0.12, z), (x, z)]
                if all(inside(p, park) and clearance(p, segments) > 0.4 for p in f):
                    b.face('marking', [(p[0], ground(*p) + 0.085, p[1]) for p in f], '#eceae2')
    x, _, z = front.at(L / 2, 0, 15.5)
    if clearance((x, z), segments) > 3.2:
        h = ground(x, z)
        lathe(b, 'stone', x, z, [(2.7, h - 0.3), (2.7, h + 0.4), (2.4, h + 0.45), (2.4, h + 0.3)], (20, 12, 8)[detail], '#cfc8b8')
        if detail < 2:
            for k in range(26):
                a = k * 2.4
                r = 2.1 * math.sqrt((k + 0.5) / 26)
                flowers(b, x + r * math.cos(a), h + 0.3, z + r * math.sin(a), 0.45, ('#e8762a', '#f0b52e', '#d23a2c'), 14 if detail == 0 else 5, k)
        if detail == 0:
            solid.tube('collision', (x, h - 0.3, z), 2.7, 2.7, 0.75, 10)
    field = [tuple(q) for q in ring('grande', 223275409)['p'][:-1]]
    if detail == 0:
        for k in range(16):
            p = (-4030 + (k * 7.3) % 66, -6970 + (k * 13.7) % 32)
            if inside(p, field) and math.dist(p, (-3968, -6947)) > 9:
                tree(s, lists, *p, 1.1 + (k % 4) * 0.15)
        for k in range(9):
            p = (-3872 + k * 6, -6978)
            if inside(p, field) and clearance(p, segments) > 2:
                tree(s, lists, *p, 0.9, shrub=k % 2 == 0)
    for k in (-1, 0, 1):
        x, _, z = front.at(L / 2 + k * 3 + (9 if k >= 0 else -9), 0, 13)
        if clearance((x, z), segments) > 1:
            flag(b, x, z, ground(x, z), 9, detail)
    rest(s, 'grande', segments, 'render', '#efece2', '#e8d489')
    clinic.enclose(s, 'grande', segments, detail, lists)
    return b


# ---------------------------------------------------------------- Thapathali Campus
def workshop(o, detail, colour, trim, roof='#c5562f', plaster=None):
    """A long low workshop: painted plinth, brick or plaster, big windows, and a lean tiled roof all round."""
    for i, w in enumerate(o.walls):
        w.quad('render', 0, w.length, 0, 0.55, 0.04, trim)
        n = max(1, round((w.length - 0.6) / 3.9))
        step = (w.length - 0.6) / n
        for k in range(n):
            u = 0.3 + (k + 0.5) * step
            if step < 2:
                continue
            if k % 7 == 3 and w.length > 20:
                w.slab('paint', u - 1.35, u + 1.35, 0, 2.9, 0.1, '#7b2a22')
                if detail == 0:
                    for q in (-0.68, 0.68):
                        w.slab('paint', u + q - 0.58, u + q + 0.58, 0.1, 2.75, 0.15, '#8d372c', 0.1)
                continue
            panes(w, u, 0.95, step - 1.15, 2.0, detail, 4, frame=WHITE, sill=WHITE)
        if detail < 2:
            for k in range(n + 1):
                u = min(w.length - 0.22, max(0.22, 0.3 + k * step))
                w.slab('render', u - 0.2, u + 0.2, 0, o.high, 0.14, trim)
        w.slab('render', -0.1, w.length + 0.1, o.high - 0.55, o.high - 0.2, 0.18, WHITE)


def thapathali(detail, ground, solid, data, world, lists):
    b = Build()
    turn = math.atan2(-19, 32)
    s = Site(b, solid, ground, (-4534, -488), turn, detail)
    segments = world.near((-4640, -610, -4460, -400), 20)
    s.segments = segments
    campus = [tuple(q) for q in ring('thapathali', 215390882)['p'][:-1]]
    solid_plans = []
    def block(ident, *a, **k):
        p = off_road(ring('thapathali', ident)['p'][:-1], segments)
        solid_plans.append(p)
        return Block(s, p, *a, **k)
    lines = thapathali_drives(segments)
    # The great workshop, 62 m long: four roofs side by side over one brick range.
    w1 = block(1173227150, 1, 4.6, colour=RED)
    workshop(w1, detail, RED, '#b5432b')
    r = w1.ring
    k0 = max(range(4), key=lambda k: math.dist(r[k], r[(k + 1) % 4]))
    p0, p1, p2, p3 = [r[(k0 + k) % 4] for k in range(4)]
    mix = lambda a, c, f: (a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f)
    y = w1.y + w1.high
    ridges = 4
    for k in range(ridges):
        a, c = (mix(p0, p3, k / ridges), mix(p1, p2, k / ridges)), (mix(p0, p3, (k + 1) / ridges), mix(p1, p2, (k + 1) / ridges))
        m = (mix(p0, p3, (k + 0.5) / ridges), mix(p1, p2, (k + 0.5) / ridges))
        L = math.dist(*m)
        at = lambda q, h: (q[0], y + h, q[1])
        b.face('tiles', [at(a[0], 0.1), at(a[1], 0.1), at(m[1], 2.4), at(m[0], 2.4)], '#e0866a', uv=[(0, 0), (L / 3, 0), (L / 3, 1.8), (0, 1.8)])
        b.face('tiles', [at(c[1], 0.1), at(c[0], 0.1), at(m[0], 2.4), at(m[1], 2.4)], '#d87c60', uv=[(0, 0), (L / 3, 0), (L / 3, 1.8), (0, 1.8)])
        b.face('render', [at(a[1], 0), at(c[1], 0), at(m[1], 2.4)], '#efe6cf')
        b.face('render', [at(c[0], 0), at(a[0], 0), at(m[0], 2.4)], '#efe6cf')
        if detail < 2:
            for q in range(5):
                f = (q + 0.5) / 5
                g = mix(m[0], m[1], f)
                b.box('metal', (g[0], y + 2.6, g[1]), (0.7, 0.5, 0.7), '#a7abae', -turn)
    # The brick teaching blocks: bands of cream, hoods over the windows, a tiled skirt at each floor.
    for ident, floors, rise, seed in ((215390883, 3, 3.3, 51), (650445370, 5, 3.4, 52), (905697350, 5, 3.3, 53), (207293066, 2, 3.3, 54)):
        o = block(ident, floors, rise)
        w = o.facing(-4534, -520, 9) if ident != 905697350 else o.facing(-4530, -470, 9)
        L = w.length
        brickwork(o, 3.9, 0.95, 1.75, 3, visor=0.45, skip=[(w, L / 2 - 2.8, L / 2 + 2.8, 1)])
        o.parapet(0.9, eave=0.95)
        o.roof(seed, 3, 3)
        porch(o, w, L / 2 - 2.8, L / 2 + 2.8, 2.95, 2.6, CREAM, 2, 0.5, None)
        if detail < 2:
            for f in range(1, floors):
                # Little roofs of tile over the stair, stepping up the middle.
                q = [w.at(L / 2 - 2.6, f * rise + 2.35, 1.15), w.at(L / 2 + 2.6, f * rise + 2.35, 1.15), w.at(L / 2 + 2.6, f * rise + 3.0, 0.1), w.at(L / 2 - 2.6, f * rise + 3.0, 0.1)]
                b.face('tiles', q, '#e0866a', uv=[(0, 0), (1.7, 0), (1.7, 0.45), (0, 0.45)])
                b.face('wood', q[::-1], '#6b4630')
        if ident == 905697350:
            board(w, L / 2, 3.9, min(9, L - 1), 1.7, 0.75, '#1f5c46', [('thapathali', 0.62, '#ffffff'), ('thapathaliEn', 0.4, '#f3d34a')], detail)
    # Cream plastered blocks: the library, the hall, the drawing blocks, the canteen.
    for ident, floors, rise, key in ((207293074, 1, 3.6, 'library'), (650445354, 2, 3.0, None), (650445368, 1, 4.2, None), (215390884, 2, 3.0, None), (341718192, 3, 3.5, 'ioe'), (207293094, 1, 3.4, None), (905712799, 1, 3.0, None), (650445372, 1, 3.0, None), (1177120162, 1, 3.4, None), (1177120163, 1, 2.8, None)):
        o = block(ident, floors, rise, 'render', '#eee0b4')
        brickwork(o, 3.8, 0.9, 1.6, 3, band='#d5c48f', posts='#e2d29c' if floors > 2 else None, visor=0.4)
        for w in o.walls:
            w.quad('render', 0, w.length, 0, 0.6, 0.035, '#9a3b2c')
        o.parapet(0.6, 'render', '#eee0b4', '#b5432b', 0.5, '#d5c48f')
        o.roof(ident % 79, 2, 1, cabin=floors > 1)
        if key:
            w = o.facing(-4534, -530, 5)
            board(w, w.length / 2, floors * rise - 0.75, min(7.5, w.length - 0.6), 0.75, 0.55, '#1f5c46', [(key, 0.4, '#ffffff')], detail)
    for line in lines:
        drive(b, line, 2.6, ground, segments, detail)
    lines = [[p[:2] for p in line[::6] + line[-1:]] for line in lines]
    # The court where they play basketball.
    court = [tuple(q) for q in ring('thapathali', 215390888)['p'][:-1]]
    b.face('concrete', [(x, max(ground(*q) for q in court) + 0.1, z) for x, z in outline(court)], '#8d9a94')
    # Hedges, clipped bushes and marigolds along the drives, trees behind.
    free = lambda p, m: inside(p, campus) and clearance(p, segments) > m and not any(inside(p, q) for q in solid_plans) and not inside(p, court)
    for line in lines:
        for a, c in zip(line, line[1:]):
            l = math.dist(a, c)
            if l < 9:
                continue
            e = ((c[0] - a[0]) / l, (c[1] - a[1]) / l)
            for side in (-1, 1):
                n = int(l / 5.5)
                for k in range(n):
                    f = [(a[0] + e[0] * (k * 5.5 + d) - e[1] * side * 3.5, a[1] + e[1] * (k * 5.5 + d) + e[0] * side * 3.5) for d in (0.6, 4.4)]
                    if all(free(p, 0.9) and min(seg(p, q) for q in lines) > 3.2 for p in f):
                        hedge(b, *f, ground, detail, segments, 0.75, flowers_=k % 2 == 0)
                        if detail == 0 and k % 3 == 1:
                            p = (f[0][0] - e[1] * side * 1.7, f[0][1] + e[0] * side * 1.7)
                            if free(p, 2) and all(min(math.dist(p, v) for v in q) > 1.2 for q in solid_plans):
                                tree(s, lists, *p, 1.15)
    # The gate on the Thapathali road, where the map has it, square to the drive.
    gx, gz, ex, ez, wide = THAPA_GATE
    gateway(s, (gx, gz), (ex, ez), wide, segments, detail, keys=('thapathali', 'thapathaliEn'))
    runs = compound(s, campus, segments, [(gx, gz, wide / 2 + 1.1)], solid_plans + [p for _, p, _ in minors('thapathali')], detail, 1.9, 'render', '#e6dcc4', '#9a3b2c', rail='#23503f')
    for key, at in (('thapathaliEn', (gx - 8, gz + 9)), ('ioe', (gx + 9, gz - 10))):
        painted(s, runs, at, key, 0.62, '#7c2418', detail)
    p = (-4527, -478)
    if free(p, 1):
        flag(b, *p, ground(*p), 10, detail)
    rest(s, 'thapathali', segments, 'render', '#eee0b4', '#b5432b')
    return b


# The mapped gate: x, z, the way it runs, and how wide the drive passes.
THAPA_GATE = (-4516.2, -456.9, 0.75, -0.66, 6.4)


def thapathali_drives(segments):
    """The campus's drives from the map, clear of every building; the first runs on out to the road."""
    campus = [tuple(q) for q in ring('thapathali', 215390882)['p'][:-1]]
    plans = [off_road(ring('thapathali', i)['p'][:-1], segments) for i in BUILDINGS['thapathali'][1]]
    out = []
    for o in PLAN['thapathali']:
        if o['kind'] == 'line' and 'highway' in o['tags'] and o['tags']['highway'] not in ('footway', 'path') and sum(inside(q, campus) for q in o['p']) > len(o['p']) * 0.6:
            line = [tuple(q) for q in o['p']]
            for end in (0, -1):
                if math.dist(line[end], THAPA_GATE[:2]) < 5:
                    d = (-THAPA_GATE[3], THAPA_GATE[2])
                    on = [(THAPA_GATE[0] + d[0] * k, THAPA_GATE[1] + d[1] * k) for k in range(0, 14, 2)]
                    line = on[::-1] + line[1:] if end == 0 else line[:-1] + on
            out.append(routed(line, plans, 2.6))
    return out


def seg(p, line):
    """How far a point is from a line of points."""
    from common import seg_distance
    return min(seg_distance(p, a, c) for a, c in zip(line, line[1:]))


# ---------------------------------------------------------------- Pulchowk Campus
def pulchowk(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4546, 1006), math.atan2(14, 35), detail)
    segments = world.near((-4660, 730, -4340, 1110), 20)
    s.segments = segments
    plans = []
    def block(ident, *a, **k):
        p = off_road(ring('pulchowk', ident)['p'][:-1], segments, 1.5)
        plans.append(p)
        return Block(s, p, *a, **k)
    # ---- the old Rana palace, now the dean's office: white stucco, green shutters, round-headed windows ----
    hall = ring('pulchowk', 15654479)
    plan = off_road(hall['p'][:-1], segments)
    plans.append(plan)
    o = Block(s, plan, 3, 4.0, 'render', '#e8e6de', holes=hall['holes'], plinth_colour='#cfcbbf')
    front = max((w for w in o.walls if not w.inner), key=lambda w: w.length)
    for w in o.walls:
        if w.length < 1.2:
            continue
        n = max(1, round((w.length - 1) / 3.7))
        step = (w.length - 1) / n
        for y, h, out in ((3.75, 0.3, 0.3), (7.75, 0.3, 0.3), (11.2, 0.45, 0.5), (11.65, 0.25, 0.75)):
            w.slab('render', -out * 0.8, w.length + out * 0.8, y, y + h, out, WHITE)
        for k in range(n):
            u = 0.5 + (k + 0.5) * step
            if detail == 2:
                w.quad('paint', u - 0.6, u + 0.6, 0.9, 10.6, 0.05, '#7f8d86')
                continue
            if w is front and abs(u - w.length / 2) < 7.6:
                continue
            for y, h, round_ in ((0.75, 2.1, False), (4.75, 1.7, True), (8.75, 1.45, False)):
                if round_:
                    w.arch('render', u, y - 0.1, 1.75, h + 0.1, 0.07, WHITE)
                    w.arch('paint', u, y, 1.3, h, 0.1, '#23483c')
                    if detail == 0:
                        for q in range(int(h / 0.16)):
                            w.quad('paint', u - 0.58, u + 0.58, y + 0.06 + q * 0.16, y + 0.1 + q * 0.16, 0.115, '#39695a')
                        w.quad('paint', u - 0.02, u + 0.02, y, y + h, 0.12, '#152c25')
                        # A stucco balcony on scrolls.
                        w.slab('render', u - 1.15, u + 1.15, y - 0.75, y - 0.6, 0.75, WHITE)
                        w.slab('render', u - 1.1, u + 1.1, y - 0.08, y + 0.04, 0.72, WHITE, 0.55)
                        for q in range(7):
                            w.slab('render', u - 1.05 + q * 0.33, u - 0.93 + q * 0.33, y - 0.6, y - 0.08, 0.68, WHITE, 0.58)
                else:
                    w.slab('paint', u - 0.82, u + 0.82, y - 0.15, y + h + 0.2, 0.08, WHITE)
                    w.quad('paint', u - 0.6, u + 0.6, y, y + h, 0.1, '#23483c')
                    if detail == 0:
                        w.quad(pane(w, u, y, 0), u - 0.4, u + 0.4, y + 0.1, y + h - 0.1, 0.115, GLASS)
                        for q in (-0.5, 0.5):
                            for z in range(int(h / 0.16)):
                                w.quad('paint', u + q - 0.08, u + q + 0.08, y + 0.05 + z * 0.16, y + 0.09 + z * 0.16, 0.115, '#39695a')
                        w.slab('render', u - 0.95, u + 0.95, y + h + 0.2, y + h + 0.32, 0.55 if y > 8 else 0.25, '#4b5f56' if y > 8 else WHITE)
            if detail == 0:
                b.face('paint', [w.at(u + step / 2 + 0.22 * math.cos(q * math.tau / 10), 10.9 + 0.22 * math.sin(q * math.tau / 10) - 0.35, 0.05) for q in range(10)], '#3a3d3b') if k < n - 1 else None
        if detail < 2:
            for u in (0.45, w.length - 0.45):
                for q in range(17):
                    w.slab('render', u - 0.45, u + 0.45, 0.1 + q * 0.66, 0.66 + q * 0.66, 0.1, WHITE)
    # The middle of its front: columns two floors high, five tall windows, a gable with a round light.
    m = front.length / 2
    front.slab('render', m - 7.6, m + 7.6, 0, 12.0, 0.9, '#ebe9e1')
    for y in (3.75, 7.75, 11.2):
        front.slab('render', m - 7.9, m + 7.9, y, y + 0.4, 1.35, WHITE)
    if detail < 2:
        for k in range(5):
            u = m + (k - 2) * 2.8
            front.arch('render', u, 4.45, 1.9, 1.75, 0.95, WHITE)
            front.arch('paint', u, 4.5, 1.45, 1.7, 0.98, '#23483c')
            front.slab('render', u - 0.75, u + 0.75, 8.65, 10.5, 0.98, WHITE, 0.9)
            front.quad(pane(front, u, 8, k), u - 0.55, u + 0.55, 8.8, 10.3, 1.0, GLASS)
        for k in range(6):
            x, y, z = front.at(m + (k - 2.5) * 2.8, 4.15, 1.12)
            column(b, x, y, z, 0.2, 3.6, detail, WHITE)
    front.gable('render', m - 7.6, m + 7.6, 12.05, 2.6, 0.95, '#ebe9e1', WHITE)
    if detail < 2:
        b.face('paint', [front.at(m + 0.5 * math.cos(q * math.tau / 12), 13.1 + 0.5 * math.sin(q * math.tau / 12), 0.98) for q in range(12)], '#33403b')
    porch(o, front, m - 5.2, m + 5.2, 3.3, 5.0, WHITE, 4, 0.55, 'pulchowkEn', '#3a3d3b', 0.36, post=WHITE)
    # A low tiled roof behind the parapet of each side.
    o.parapet(0.7, 'render', '#e8e6de', WHITE)
    o.roof(61, 3, 2)
    # ---- the ICT building: orange brick, a glass hall between two wings, the tall fin with its sign ----
    ict = block(231787044, 5, 3.4, colour=ORANGE)
    door = ict.facing(-4545, 880, 7)
    for w in ict.walls:
        n = max(1, round((w.length - 1) / 3.4))
        for f in range(5):
            w.slab('render', -0.05, w.length + 0.05, f * 3.4 + 3.0, f * 3.4 + 3.3, 0.06, '#e8dcc6')
            if w is door or w.length < 3:
                continue
            for k in range(n):
                u = 0.5 + (w.length - 1) * (k + 0.5) / n
                panes(w, u, f * 3.4 + 0.85, 0.95, 1.75, detail, 1, frame='#e8e4d8')
                if detail < 2:
                    w.quad('render', u + 0.52, u + 0.95, f * 3.4 + 0.85, f * 3.4 + 2.6, 0.05, WHITE)
    curtain(door, 0.5, door.length - 0.5, 0.2, 13.8, detail, 0.5, (1.3, 1.7), '#39443f')
    if detail < 2:
        for u in (0.5, door.length / 2, door.length - 0.5):
            x, y, z = door.at(u, 0, 1.0)
            b.tube('metal', (x, y - 0.3, z), 0.12, 0.12, 14.2, 8, '#a8262b')
    ict.parapet(0.9, colour=ORANGE, coping=WHITE, eave=0.35, eave_colour='#e8dcc6')
    ict.roof(62, 3, 4)
    c = door.at(door.length + 3.2, 0, -2.4)
    fin = Block(s, [(c[0] + door.e[0] * u - door.n[0] * v, c[2] + door.e[1] * u - door.n[1] * v) for u, v in ((-1.9, 0), (1.9, 0), (1.9, 5), (-1.9, 5))], 1, 5.2, 'brick', ORANGE, base=ict.y + ict.high, hard=False)
    for w in fin.walls:
        w.slab('render', -0.1, w.length + 0.1, 5.2, 5.4, 0.12, WHITE, -2)
        if w.length < 4.2:
            board(w, w.length / 2, 2.9, w.length - 0.7, 1.5, 0.15, '#26313a', [('ict', 0.62, '#ffffff')], detail)
    # ---- the departments: red brick with pale bands and strips of windows, deep flat eaves ----
    for ident, floors, rise, seed, tone in ((134726889, 3, 3.6, 71, RED), (508358086, 2, 3.7, 72, RED), (194878171, 3, 3.7, 73, RED), (1511910887, 3, 3.6, 74, ORANGE), (183402395, 3, 3.1, 75, RED), (183402396, 4, 3.7, 76, ORANGE), (508330870, 3, 4.1, 77, ORANGE), (183402406, 2, 3.4, 78, RED)):
        o = block(ident, floors, rise, colour=tone)
        w = o.facing(*middle([q for q in campus_road()]), 9)
        L = w.length
        brickwork(o, 4.0, 0.9, 1.85, 4, band=CREAM if tone == ORANGE else '#cbbfa8', posts=CREAM if ident == 1511910887 else None, visor=0.0 if ident == 1511910887 else 0.35, skip=[(w, L / 2 - 2.6, L / 2 + 2.6, 1)])
        o.parapet(0.75, colour=tone, eave=1.05, eave_colour='#d6ccb6')
        o.roof(seed, 3, 2)
        porch(o, w, L / 2 - 2.6, L / 2 + 2.6, 2.9, 2.8, '#d9cfb9', 2, 0.45, None)
        if ident in NAMED:
            board(w, L / 2, 3.45, min(L - 1, 8.5 if ident != 183402406 else 4.4), 0.9, 0.5, '#1d3f73', [(NAMED[ident], 0.5, '#ffffff')], detail)
        if ident == 194878171 and detail < 2:
            # The round brick stair tower of the architecture block.
            v = o.facing(-4570, 1040, 8)
            x, _, z = v.at(v.length * 0.3, 0, 0.6)
            sides = 20 if detail == 0 else 10
            y = o.y
            lathe(b, 'brick', x, z, [(3.0, y + o.low), (3.0, y + 12.6)], sides, RED)
            for f in range(3):
                lathe(b, 'render', x, z, [(3.02, y + f * 3.7 + 3.2), (3.2, y + f * 3.7 + 3.25), (3.2, y + f * 3.7 + 3.55), (3.02, y + f * 3.7 + 3.6)], sides, '#cbbfa8')
                lathe(b, 'glass', x, z, [(3.04, y + f * 3.7 + 1.0), (3.04, y + f * 3.7 + 2.7)], sides, GLASS)
            b.face('concrete', [(x + 3.0 * math.cos(-k * math.tau / sides), y + 12.6, z + 3.0 * math.sin(-k * math.tau / sides)) for k in range(sides)], '#a9a59b')
            if detail == 0:
                solid.tube('collision', (x, y - 1, z), 3.0, 3.0, 8, 12)
    # ---- workshops, laboratories and offices: one and two floors ----
    for ident, floors, rise in ((134726857, 3, 3.5), (134726859, 2, 2.9), (134726892, 1, 3.4), (183402397, 1, 4.6), (213036308, 2, 2.8), (183402389, 2, 3.4), (650439821, 2, 3.4), (328589589, 1, 5.2), (183402407, 1, 5.2), (183402400, 2, 3.0), (183402391, 3, 3.0), (508358077, 2, 4.0)):
        o = block(ident, floors, rise, colour=RED)
        if floors == 1:
            workshop(o, detail, RED, '#cbbfa8')
        else:
            brickwork(o, 4.0, 0.9, 1.7, 3, band='#cbbfa8')
        o.parapet(0.6, eave=0.7, eave_colour='#d6ccb6')
        o.roof(ident % 71, 2, 2, cabin=floors > 1)
    # ---- drives, gardens, the gate ----
    whole = [tuple(q) for q in ring('pulchowk', 5249971)['p'][:-1]]
    free = lambda p, m: clearance(p, segments) > m and not any(inside(p, q) for q in plans)
    for ident in (193081606, 2617276, 439254037, 439262211, 439262215, 439262216):
        g = [tuple(q) for q in ring('pulchowk', ident)['p'][:-1]]
        for a, c in zip(g, g[1:] + g[:1]):
            l = math.dist(a, c)
            for k in range(int(l / 5)):
                f = [mix2(a, c, (k * 5 + d) / l) for d in (0.5, 3.9)]
                mm = middle(g)
                f = [(p[0] + (mm[0] - p[0]) * 0.07, p[1] + (mm[1] - p[1]) * 0.07) for p in f]
                if all(free(p, 1.4) and min((math.dist(p, v) for q in plans for v in q), default=9) > 1.6 for p in f):
                    hedge(b, *f, ground, detail, segments, 0.6, '#6f8a35' if k % 2 else '#4d7030')
        if detail == 0:
            for k in range(12):
                x, z = min(p[0] for p in g) + chance(k, ident) * (max(p[0] for p in g) - min(p[0] for p in g)), min(p[1] for p in g) + chance(ident, k, 2) * (max(p[1] for p in g) - min(p[1] for p in g))
                if inside((x, z), g) and free((x, z), 2.2):
                    if k % 4 == 0:
                        norfolk(b, x, ground(x, z), z, 7.5 + chance(k, 5) * 3, detail, seed=k)
                        solid.box('collision', (x, ground(x, z) + 1.2, z), (0.35, 2.4, 0.35))
                    else:
                        tree(s, lists, x, z, 1.1, shrub=k % 4 != 1)
    # The fountain before the palace.
    x, _, z = front.at(m, 0, 24)
    if free((x, z), 5):
        h = ground(x, z)
        lathe(b, 'stone', x, z, [(4.2, h - 0.4), (4.2, h + 0.5), (3.7, h + 0.55), (3.7, h + 0.35)], (28, 14, 8)[detail], '#d8d2c4')
        b.face('glass', [(x + 3.7 * math.cos(-k * math.tau / 20), h + 0.4, z + 3.7 * math.sin(-k * math.tau / 20)) for k in range(20)], GLASS)
        if detail < 2:
            lathe(b, 'stone', x, z, [(0.6, h + 0.3), (0.35, h + 1.0), (1.3, h + 1.35), (1.3, h + 1.45), (0.2, h + 1.4), (0.1, h + 2.3)], 12, '#cfc8b8')
        if detail == 0:
            solid.tube('collision', (x, h - 0.4, z), 4.2, 4.2, 1.0, 12)
    for u in (-9, 9):
        x, _, z = front.at(m + u, 0, 12)
        if free((x, z), 2):
            norfolk(b, x, ground(x, z), z, 11, detail, seed=u)
    x, _, z = front.at(m, 0, 15)
    if free((x, z), 1):
        flag(b, x, z, ground(x, z), 12, detail)
    # The walls and the three mapped gates. The way in from the Pulchowk road has the name over it.
    stands = plans + [p for _, p, _ in minors('pulchowk')] + PULCHOWK_KEPT
    gates = [(x, z, wide / 2 + 1.1) for x, z, _, _, wide, _ in PULCHOWK_GATES]
    runs = compound(s, WEST, segments, gates, stands, detail, 1.7, rail='#2f5fa0')
    runs += compound(s, whole, segments, gates, stands, detail, 1.7, rail='#2f5fa0', limit=lambda p: p[0] < -4345 and p[1] > 735)
    for x, z, ex, ez, wide, keys in PULCHOWK_GATES:
        gateway(s, (x, z), (ex, ez), wide, segments, detail, keys=keys, panel='#1d3f73', iron='#2f5fa0')
        n = 1 if keys[0] == 'pulchowk' else -1
        painted(s, runs, (x + ex * 9 * n, z + ez * 9 * n), 'pulchowkEn', 0.7, '#ffffff', detail, 'paint', '#1d3f73', 10)
        painted(s, runs, (x - ex * 10 * n, z - ez * 10 * n), 'ioe', 0.5, '#7c2418', detail)
    rest(s, 'pulchowk', segments, 'brick', RED, '#cbbfa8')
    return b


def campus_road():
    """The middle of the campus, which its departments face."""
    return [(-4500, 880), (-4440, 860), (-4520, 960)]


def mix2(a, c, f):
    return (a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f)


# What stands over the doors, from the names on the map.
NAMED = {183402406: 'library', 134726889: 'electrical', 194878171: 'architecture', 1511910887: 'civil', 183402395: 'mechanical', 183402396: 'science', 508330870: 'science'}
# The mapped gates: x, z, the way each runs, how wide the lane passes, and the names over it.
PULCHOWK_GATES = [(-4650.2, 957.5, 0.52, -0.85, 5.6, ('pulchowk', 'pulchowkEn')), (-4490.5, 875.3, 0.38, 0.92, 5.6, ('ioeNe', 'pulchowkEn')), (-4465.5, 862.4, -0.42, -0.91, 5.6, ('ioeNe', 'pulchowkEn'))]
# The fence round the part west of the lane, from the map.
WEST = [tuple(q) for q in next(o for o in PLAN['pulchowk'] if o['id'] == 328549408 and o['kind'] == 'line')['p'][:-1]]
PULCHOWK_KEPT = [[tuple(q) for q in o['p'][:-1]] for o in PLAN['pulchowk'] if o['kind'] == 'area' and 'building' in o['tags']]

BUILDINGS = {
    'teaching': ('teaching', (2421673, 649366172, 181427346, 181561299, 908433742, 649366168)),
    'norvic': ('norvic', (904960933, 904960932, 904960934, 228485096, 228485095, 904960925, 904960926, 904960930, 904960931, 904960937)),
    'grande': ('grande', (1486897996, 340743119, 340743120, 343868563, 343869262)),
    'thapathali': ('thapathali', (1173227150, 215390883, 650445370, 905697350, 207293066, 207293074, 650445354, 650445368, 215390884, 341718192, 207293094, 905712799, 650445372, 1177120162, 1177120163)),
    'pulchowk': ('pulchowk', (15654479, 231787044, 134726889, 508358086, 194878171, 1511910887, 183402395, 183402396, 508330870, 183402406, 134726857, 134726859, 134726892, 183402397, 213036308, 183402389, 650439821, 328589589, 183402407, 183402400, 183402391, 508358077)),
}
NAMES = tuple(BUILDINGS)
GROUNDS = {'grande': 223275409, 'thapathali': 215390882, 'norvic': 124304055, 'pulchowk': 5249971}


def clears(name):
    """The outlines the game's own houses make way for."""
    site, ids = BUILDINGS[name]
    out = [[list(q) for q in ring(site, i)['p'][:-1]] for i in ids]
    out += [[list(q) for q in p] for _, p, _ in minors(name)]
    if name == 'teaching':
        # The forecourt before the great porch.
        s = Site(None, None, None, TEACH, TEACH_TURN, 0)
        out.append([list(s.p(u, v)) for u, v in ((-74, 0), (2, 0), (2, 33), (-74, 33))])
    return out


def grounds(name):
    """Where the street's poles, wires and drains stay away."""
    if name == 'pulchowk':
        return [[list(q) for q in ring(name, GROUNDS[name])['p'][:-1]], [list(q) for q in WEST]]
    if name in GROUNDS:
        return [[list(q) for q in ring(name, GROUNDS[name])['p'][:-1]]]
    if name != 'teaching':
        return [[list(q) for q in ring(name, i)['p'][:-1]] for i in BUILDINGS[name][1]]
    return [[list(q) for q in clinic.TEACH_RING]]


def drives(name):
    """Ground the drives drawn here cover, and the ways in at the gates: nothing may be set down there."""
    if name == 'thapathali':
        return [q for line in thapathali_drives(world_roads((-4640, -610, -4460, -400))) for q in along(line)]
    if name == 'pulchowk':
        return [mouth(x, z, ex, ez, wide) for x, z, ex, ez, wide, _ in PULCHOWK_GATES]
    if name in clinic.BOX:
        return [mouth(*g, 7) for g in clinic.gates(name, world_roads(clinic.BOX[name]))]
    return []


def mouth(x, z, ex, ez, wide, deep=5.5):
    """The ground in a gateway, a little way in and out."""
    u = wide / 2 + 1.6
    return [[round(x + ex * a * u - ez * c * deep, 2), round(z + ez * a * u + ex * c * deep, 2)] for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


_world = None
def world_roads(rect):
    global _world
    _world = _world or Map()
    return _world.near(rect, 20)


# Name, builder, the ground it covers.
SITES = [('teaching', teaching, [-3606, -5187, -3343, -4985]), ('norvic', norvic, [-4560, -50, -4465, 58]), ('grande', grande, [-4050, -7015, -3788, -6895]),
         ('thapathali', thapathali, [-4635, -603, -4464, -409]), ('pulchowk', pulchowk, [-4650, 735, -4345, 1110])]

import clinic  # noqa: E402  (it needs what is above)
