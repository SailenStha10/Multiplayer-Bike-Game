# Walls, windows, roofs and lettering for the large public buildings (civic.py, airport.py).
import json, math
from common import DATA, chance, inside

GREEN_WOOD, GLASS = '#24604a', '#ffffff'
_signs = None


def signed(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))


def outline(ring):
    """The corners once each, in the order that puts every wall's front outside, a sharp corner first."""
    ring = [tuple(p) for p in ring]
    if math.dist(ring[0], ring[-1]) < 0.05:
        ring = ring[:-1]
    if signed(ring) > 0:
        ring = ring[::-1]
    for k in range(len(ring)):
        a, b, c = ring[k], ring[(k + 1) % len(ring)], ring[(k + 2) % len(ring)]
        if (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1:
            return ring[k:] + ring[:k]
    return ring


class Wall:
    """An upright plane from a to c: u metres along it, y up from its foot, `out` in front of it."""

    def __init__(self, b, a, c, y):
        self.b, self.a, self.y = b, a, y
        self.length = math.dist(a, c) or 0.01
        self.e = ((c[0] - a[0]) / self.length, (c[1] - a[1]) / self.length)
        self.n = (-self.e[1], self.e[0])
        # The turn a box needs to lie along the wall, and whether its plan is read from the other end.
        self.yaw, self.flip = math.atan2(-self.e[1], self.e[0]), False

    def at(self, u, y, out=0.0):
        return (self.a[0] + self.e[0] * u + self.n[0] * out, self.y + y, self.a[1] + self.e[1] * u + self.n[1] * out)

    def quad(self, mat, u0, u1, y0, y1, out, colour, s=3.0):
        self.b.face(mat, [self.at(u0, y0, out), self.at(u1, y0, out), self.at(u1, y1, out), self.at(u0, y1, out)], colour,
                    uv=[(u0 / s, y0 / s), (u1 / s, y0 / s), (u1 / s, y1 / s), (u0 / s, y1 / s)])

    def slab(self, mat, u0, u1, y0, y1, out, colour, back=0.0, s=3.0):
        """A block standing `out` from the wall: a sill, a cornice, a pier."""
        self.quad(mat, u0, u1, y0, y1, out, colour, s)
        w, h = (u1 - u0) / s, (y1 - y0) / s
        d = (out - back) / s
        at = self.at
        self.b.face(mat, [at(u0, y1, out), at(u1, y1, out), at(u1, y1, back), at(u0, y1, back)], colour, uv=[(0, 0), (w, 0), (w, d), (0, d)])
        self.b.face(mat, [at(u0, y0, back), at(u1, y0, back), at(u1, y0, out), at(u0, y0, out)], colour, uv=[(0, 0), (w, 0), (w, d), (0, d)])
        self.b.face(mat, [at(u0, y0, back), at(u0, y0, out), at(u0, y1, out), at(u0, y1, back)], colour, uv=[(0, 0), (d, 0), (d, h), (0, h)])
        self.b.face(mat, [at(u1, y0, out), at(u1, y0, back), at(u1, y1, back), at(u1, y1, out)], colour, uv=[(0, 0), (d, 0), (d, h), (0, h)])

    def arch(self, mat, u, y, w, h, out, colour, n=8):
        """A round-topped shape, `h` to where the round begins."""
        pts = [self.at(u - w / 2, y, out), self.at(u + w / 2, y, out)]
        pts += [self.at(u + w / 2 * math.cos(k * math.pi / n), y + h + w / 2 * math.sin(k * math.pi / n), out) for k in range(n + 1)]
        self.b.face(mat, pts, colour)

    def gable(self, mat, u0, u1, y, rise, out, colour, trim, back=0.0):
        """A pediment, with a raised edge."""
        m = (u0 + u1) / 2
        self.b.face(mat, [self.at(u0, y, out), self.at(u1, y, out), self.at(m, y + rise, out)], colour)
        self.slab(mat, u0 - 0.4, u1 + 0.4, y - 0.45, y, out + 0.35, trim, back)
        for a, c in ((u0 - 0.4, m), (m, u1 + 0.4)):
            ya, yc = (y, y + rise) if a < m else (y + rise, y)
            f = [self.at(a, ya, out + 0.35), self.at(c, yc, out + 0.35), self.at(c, yc + 0.5, out + 0.35), self.at(a, ya + 0.5, out + 0.35)]
            self.b.face(mat, f, trim)
            self.b.face(mat, [f[3], f[2], self.at(c, yc + 0.5, back), self.at(a, ya + 0.5, back)], trim)

    def write(self, key, u, y, height, out, colour, mat='paint'):
        """A name in raised letters, its middle at u."""
        global _signs
        _signs = _signs or json.load(open(f'{DATA}/signs.json'))
        s = _signs[key]
        k = height / s['h']
        for x0, y0, x1, y1 in s['rects']:
            self.quad(mat, u + (x0 - s['w'] / 2) * k, u + (x1 - s['w'] / 2) * k, y + y0 * k, y + y1 * k, out, colour)


def pane(w, u, y, k):
    """Which glass a window has: some have a light on after dark."""
    return 'lit' if chance(w.a[0] + u, w.a[1] + y, k) > 0.72 else 'glass'


def window(w, u, y, wide, high, detail, trim, frame='#e9e6de', shutters=None, head=None, mat='render', top=False):
    """A window with its middle at u and its sill at y."""
    a, c = u - wide / 2, u + wide / 2
    if detail == 2:
        return
    if detail == 0:
        w.slab(mat, a - 0.2, c + 0.2, y - 0.2, y, 0.2, trim)
        for p, q in ((a - 0.18, a), (c, c + 0.18)):
            w.slab(mat, p, q, y, y + high, 0.12, trim)
        w.slab(mat, a - 0.25, c + 0.25, y + high, y + high + 0.22, 0.2, trim)
        if head == 'gable':
            w.gable(mat, a - 0.2, c + 0.2, y + high + 0.65, 0.5, 0.12, trim, trim)
    else:
        w.quad(mat, a - 0.2, c + 0.2, y - 0.2, y + high + 0.2, 0.04, trim)
        if not shutters:
            w.quad('paint', a, c, y, y + high, 0.06, frame)
            for p, q in ((a + 0.09, u - 0.05), (u + 0.05, c - 0.09)):
                w.quad(pane(w, u, y, 1), p, q, y + 0.09, y + high - 0.09, 0.08, GLASS)
            return
    if shutters:
        w.quad('paint', a, c, y, y + high, 0.06, shutters)
        if detail == 0:
            for p, q in ((a + 0.1, u - 0.05), (u + 0.05, c - 0.1)):
                w.quad(pane(w, u, y, p), p, q, y + high * 0.42, y + high * 0.66, 0.08, GLASS)
                w.quad(pane(w, u, y, q), p, q, y + high * 0.7, y + high - 0.1, 0.08, GLASS)
        return
    w.quad(pane(w, u, y, 1), a, c, y, y + high, 0.06, GLASS)
    if detail == 0:
        n = max(2, round(wide / 0.8))
        for k in range(n + 1):
            x = a + (c - a - 0.07) * k / n
            w.quad('paint', x, x + 0.07, y, y + high, 0.085, frame)
        for v in (0, 0.68, 1):
            w.quad('paint', a, c, y + (high - 0.07) * v, y + (high - 0.07) * v + 0.07, 0.09, frame)


def row(w, y, wide, high, gap, detail, trim, edge=1.6, skip=(), **style):
    """Windows evenly along a wall, about `gap` metres apart; none between the pairs in `skip`."""
    room = w.length - edge * 2
    if room < wide:
        return
    n = max(1, round(room / gap))
    if detail == 2:
        # From afar a row of windows is one darker band.
        w.quad('paint', edge, w.length - edge, y + high * 0.15, y + high * 0.85, 0.05, style.get('band', '#6d7674'))
        return
    style.pop('band', None)
    for k in range(n):
        u = edge + room * (k + 0.5) / n
        if any(p < u < q for p, q in skip):
            continue
        window(w, u, y, wide, high, detail, trim, **style)


def cornice(walls, y, high, out, colour, mat='render'):
    for w in walls:
        w.slab(mat, -out, w.length + out, y, y + high, out, colour)


def balustrade(walls, y, detail, colour, gap=0.6, mat='render', back=0.25):
    for w in walls:
        w.slab(mat, 0, w.length, y + 0.85, y + 1.02, 0.12, colour, -back)
        w.slab(mat, 0, w.length, y, y + 0.14, 0.12, colour, -back)
        w.quad(mat, 0, w.length, y + 0.14, y + 0.85, -back, '#b9b5aa' if detail == 2 else colour)
        if detail:
            continue
        for k in range(int(w.length / gap)):
            u = (k + 0.5) * gap
            thick = 0.34 if k % 8 == 0 else 0.1
            w.slab(mat, u - thick / 2, u + thick / 2, y + 0.14, y + 0.85, 0.08, colour, -back)


def column(b, x, y, z, r, high, detail, colour, cap=None, mat='render', sides=12):
    b.tube(mat, (x, y + 0.35, z), r, r * 0.86, high - 0.8, (sides, 8, 4)[detail], colour, cap=False)
    if detail < 2:
        b.box(mat, (x, y + 0.17, z), (r * 2.7, 0.35, r * 2.7), colour, skip=('bottom',))
        b.box(mat, (x, y + high - 0.25, z), (r * 2.6, 0.5, r * 2.6), cap or colour)


class Site:
    """Buildings that share one angle: u and v are metres along and across, from an origin."""

    def __init__(self, b, solid, ground, origin, angle, detail):
        self.b, self.solid, self.ground, self.o, self.angle, self.detail = b, solid, ground, origin, angle, detail
        self.c, self.s = math.cos(angle), math.sin(angle)

    def p(self, u, v):
        return (self.o[0] + u * self.c - v * self.s, self.o[1] + u * self.s + v * self.c)

    def floor(self, ring):
        """The highest ground under an outline: the building's floor; its foot reaches the lowest."""
        ys = [self.ground(*q) for q in ring]
        return max(ys), min(ys)

    def block(self, u0, u1, v0, v1, high, mat, colour, base=None, lift=0.15, foot='#a9a398', cap=True, hard=True):
        """An upright box, walls south, east, north, west. Returns (walls, height of its floor)."""
        ring = [self.p(u0, v1), self.p(u1, v1), self.p(u1, v0), self.p(u0, v0)]
        return self.raised(ring, high, mat, colour, base, lift, foot, cap, hard)

    def raised(self, ring, high, mat, colour, base=None, lift=0.15, foot='#a9a398', cap=True, hard=True):
        top, low = self.floor(ring)
        y = top + lift if base is None else base
        walls = []
        for a, c in zip(ring, ring[1:] + ring[:1]):
            w = Wall(self.b, a, c, y)
            w.quad(mat, 0, w.length, 0, high, 0, colour)
            if base is None:
                w.quad('stone', 0, w.length, low - 0.5 - y, 0, 0.0, foot)
            if hard and self.detail == 0:
                Wall(self.solid, a, c, y).quad('collision', 0, w.length, min(-0.5, low - 0.5 - y), high, 0, colour)
            walls.append(w)
        if cap:
            self.b.face('concrete', [(x, y + high, z) for x, z in ring], '#b6b2a8')
        return walls, y

    def hip(self, u0, u1, v0, v1, y, rise, over, colour, timber='#5a3a28', mat='tiles', deck=0.0):
        """A tiled roof sloping up from all four sides, to a ridge or to a flat deck `deck` metres in."""
        U0, U1, V0, V1 = u0 - over, u1 + over, v0 - over, v1 + over
        inset = deck or min(U1 - U0, V1 - V0) / 2
        a = [(U0, V1), (U1, V1), (U1, V0), (U0, V0)]
        i = [(U0 + inset, V1 - inset), (U1 - inset, V1 - inset), (U1 - inset, V0 + inset), (U0 + inset, V0 + inset)]
        at = lambda q, h: (self.p(*q)[0], h, self.p(*q)[1])
        for k in range(4):
            n = (k + 1) % 4
            # Texture along the eave and up the slope.
            long = math.dist(a[k], a[n])
            slope = math.hypot(inset, rise)
            if math.dist(i[k], i[n]) < 0.05:
                self.b.face(mat, [at(a[k], y), at(a[n], y), at(i[n], y + rise)], colour, uv=[(0, 0), (long / 3, 0), (long / 6, slope / 3)])
            else:
                self.b.face(mat, [at(a[k], y), at(a[n], y), at(i[n], y + rise), at(i[k], y + rise)], colour, uv=[(0, 0), (long / 3, 0), ((long - inset) / 3, slope / 3), (inset / 3, slope / 3)])
            self.b.face('wood', [at(a[k], y - 0.28), at(a[n], y - 0.28), at(a[n], y), at(a[k], y)], timber)
        if deck:
            self.b.face('concrete', [at(q, y + rise) for q in i], '#a5a49e')
        if self.detail < 2 and over > 0.3:
            self.b.face('wood', [at(q, y - 0.28) for q in reversed(a)], timber)


def flag(b, x, z, y, high, detail):
    """A pole with Nepal's two-pointed flag."""
    b.tube('metal', (x, y, z), 0.07, 0.04, high, 6, '#c9ccd0')
    s = min(2.6, high * 0.22)
    top = y + high - 0.1
    for grow, colour, out in ((1.0, '#1d3f8f', 0.0), (0.86, '#c8102e', 0.02)):
        for side in (out, -out) if out else (0,):
            for drop in (0, 0.48):
                h, w, m = s * 0.62 * grow, s * 0.8 * grow, s * (1 - grow) * 0.32
                f = [(x + 0.06, top - s * drop - m - h, z + side), (x + 0.06 + w, top - s * drop - m - h, z + side), (x + 0.06, top - s * drop - m, z + side)]
                b.face('cloth', f, colour)


def tree(site, lists, x, z, size=1.0, shrub=False):
    if site.detail:
        return
    lists['shrubs' if shrub else 'trees'].append([round(x, 1), round(z, 1), size])
    if not shrub:
        site.solid.box('collision', (x, site.ground(x, z) + 1.2, z), (0.45, 2.4, 0.45))


def flowers(b, x, y, z, wide, colours, n, seed=0):
    """A clump of small open flowers over narrow leaves."""
    for k in range(n):
        a, r = chance(seed, k) * math.tau, wide * math.sqrt(chance(k, seed, 2))
        px, pz, h, q = x + r * math.cos(a), z + r * math.sin(a), y + 0.1 + 0.16 * chance(seed, k, 3) * (1.3 - r / wide), 0.035 + 0.025 * chance(k, 7, seed)
        lean, side = (chance(k, seed, 4) - 0.5) * 0.9, (chance(k, seed, 5) - 0.5) * 0.9
        b.face('foliage', [(px + q * math.cos(-i * math.tau / 5), h + q * (math.cos(-i * math.tau / 5) * lean + math.sin(-i * math.tau / 5) * side), pz + q * math.sin(-i * math.tau / 5)) for i in range(5)], colours[int(chance(seed, k, 6) * len(colours)) % len(colours)])
        if k % 2:
            c, t = math.cos(a * 3), math.sin(a * 3)
            b.face('foliage', [(px - t * 0.02, y, pz + c * 0.02), (px + t * 0.02, y, pz - c * 0.02), (px + c * 0.11, h + 0.02, pz + t * 0.11)], ('#3f6f2c', '#4f8236', '#35602a')[k % 3])


def clipped(b, x, y, z, r, detail, tone='#36552b', squash=1.0, seed=0):
    """A bush cut to a ball: a close dark mass with leaves standing off it."""
    from parks import lathe
    n = (12, 8, 6)[detail]
    lathe(b, 'foliage', x, z, [(r * 0.94 * math.sin(i * math.pi / 6), y - r * squash * math.cos(i * math.pi / 6)) for i in range(7)], n, tone)
    if detail == 0:
        for k in range(int(110 * r * r) + 14):
            u, a = 1 - 2 * chance(seed, k), k * 2.39996
            q = math.sqrt(1 - u * u)
            d = (q * math.cos(a), u, q * math.sin(a))
            sprig(b, (x + d[0] * r * 0.95, y + d[1] * r * 0.95 * squash, z + d[2] * r * 0.95), d, 0.13, seed + k)


def sprig(b, at, out, size, seed):
    """One leaf standing off a clipped bush."""
    a = chance(seed, 11) * math.tau
    t = (math.cos(a) - out[0] * 0.3, 0.55 + 0.4 * chance(seed, 12), math.sin(a) - out[2] * 0.3)
    w = (out[1] * t[2] - out[2] * t[1], out[2] * t[0] - out[0] * t[2], out[0] * t[1] - out[1] * t[0])
    p = lambda i, j, k: tuple(at[n] + t[n] * i * size + w[n] * j * size + out[n] * k * size for n in range(3))
    b.face('foliage', [p(-0.5, 0, 0), p(0.1, -0.35, 0.3), p(0.7, 0, 0.55), p(0.1, 0.35, 0.3)], ('#4a7434', '#3b6029', '#5a8a3e', '#456d31')[int(chance(seed, 13) * 4) % 4])


def norfolk(b, x, y, z, high, detail, seed=0):
    """A Norfolk pine: level whorls of drooping branches, shorter toward the top."""
    b.tube('wood', (x, y, z), high * 0.018, 0.03, high, (7, 5, 4)[detail], '#5d4a38')
    tiers = (14, 7, 5)[detail]
    for t in range(tiers):
        f = t / tiers
        h, r = y + high * (0.12 + 0.86 * f), high * 0.24 * (1 - f) ** 0.8 + 0.16
        n = (10, 6, 5)[detail]
        for k in range(n):
            a = k * math.tau / n + t * 0.7 + seed + chance(t, k) * 0.35
            c, s = math.cos(a), math.sin(a)
            q = r * (0.85 + 0.3 * chance(k, t, seed))
            tone = ('#2f5029', '#3a6030', '#274524')[(k + t) % 3]
            at = lambda d, lift, side: (x + c * d - s * side, h + lift, z + s * d + c * side)
            # Each branch dips and turns up again at its tip, with needles spread on both sides.
            if detail == 0:
                # A thin stem with sprays of needles in pairs along it, shorter toward the tip.
                lift = lambda d: 0.04 - q * 0.4 * (d / q) * (1 - d / q) + q * 0.02
                b.face('foliage', [at(0, lift(0), 0.03), at(q, lift(q), 0.012), at(q, lift(q), -0.012), at(0, lift(0), -0.03)], '#4a4a30')
                for i in range(6):
                    d = q * (0.16 + i * 0.145)
                    far, w = q * (0.27 - i * 0.03) + 0.04, q * 0.055 + 0.02
                    for sg in (-1, 1):
                        f = [at(d - w, lift(d), 0), at(d + w, lift(d), 0), at(d + far * 0.75 + w * 0.4, lift(d) + far * 0.12, sg * far), at(d + far * 0.75 - w * 0.4, lift(d) + far * 0.12, sg * far)]
                        b.face('foliage', f if sg < 0 else f[::-1], tone)
                continue
            for w, up in ((0.2, 0.0),):
                wide = q * w + 0.05
                b.face('foliage', [at(0, 0.04 + up, wide * 0.4), at(q * 0.55, -q * 0.1 + up, wide), at(q * 0.55, -q * 0.1 + up, -wide), at(0, 0.04 + up, -wide * 0.4)], tone)
                b.face('foliage', [at(q * 0.55, -q * 0.1 + up, wide), at(q, -q * 0.03 + up * 0.5, wide * 0.25), at(q, -q * 0.03 + up * 0.5, -wide * 0.25), at(q * 0.55, -q * 0.1 + up, -wide)], tone)


def boundary(site, ring, segments, clearance, high, mat, colour, cap, gates=(), step=6.0):
    """A wall along an outline, left open where a road comes through and at the gates."""
    b, solid, ground, detail = site.b, site.solid, site.ground, site.detail
    for a, c in zip(ring, ring[1:]):
        n = max(1, math.ceil(math.dist(a, c) / step))
        for k in range(n):
            p = tuple(a[i] + (c[i] - a[i]) * k / n for i in (0, 1))
            q = tuple(a[i] + (c[i] - a[i]) * (k + 1) / n for i in (0, 1))
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if any(math.dist(m, g[:2]) < g[2] for g in gates) or min(clearance(p, segments), clearance(q, segments), clearance(m, segments)) < 0.7:
                continue
            y = min(ground(*p), ground(*q)) - 0.3
            top = max(ground(*p), ground(*q)) + high
            length = math.dist(p, q)
            yaw = math.atan2(-(q[1] - p[1]), q[0] - p[0])
            b.box(mat, (m[0], (y + top) / 2, m[1]), (length, top - y, 0.34), colour, yaw, skip=('bottom',))
            if detail < 2:
                b.box('render', (m[0], top + 0.08, m[1]), (length, 0.18, 0.5), cap, yaw)
            if detail == 0:
                b.box(mat, (p[0], (y + top) / 2 + 0.12, p[1]), (0.5, top - y + 0.25, 0.5), colour, yaw, skip=('bottom',))
                solid.box('collision', (m[0], (y + top) / 2, m[1]), (length, top - y, 0.4), yaw=yaw)


def lawn(b, ring, ground, segments, clearance, detail, cell=2.5, keep=0.4):
    """Mown grass over an outline, clear of the roads."""
    cell *= (1, 2, 4)[detail]
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    for i in range(math.floor(min(xs) / cell), math.ceil(max(xs) / cell)):
        for j in range(math.floor(min(zs) / cell), math.ceil(max(zs) / cell)):
            m = ((i + 0.5) * cell, (j + 0.5) * cell)
            if not inside(m, ring) or clearance(m, segments) < cell * 0.71 + keep:
                continue
            q = [(i * cell, (j + 1) * cell), ((i + 1) * cell, (j + 1) * cell), ((i + 1) * cell, j * cell), (i * cell, j * cell)]
            b.face('lawn', [(x, ground(x, z) + 0.05, z) for x, z in q], '#ffffff', shade=[0.92 + 0.08 * chance(i, j)] * 4)
