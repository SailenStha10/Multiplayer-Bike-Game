# Small things that make an airport: signs, lamps, flags, seats, trolleys, counters, and what stands on the
# apron. Used by airport.py, airfield.py and airgate.py. All sizes are ordinary ones, estimated from photos.
import json, math
import facade
from bhaktapur import limb
from common import DATA, Build, chance, clearance, inside
from facade import Site, Wall
from parks import lathe

STEEL, WHITE, INK, YELLOW, BLACK = '#b9bfc4', '#f1f2ee', '#22282d', '#f0b90f', '#1c1d1e'
BANNERS = ('#c8102e', '#1f4fb0', '#f0c419', '#e8e8e6', '#e2562a', '#d31f6a', '#1f8f6a', '#19a3c4', '#6a2c91', '#38b04a')


def signs():
    facade._signs = facade._signs or json.load(open(f'{DATA}/signs.json'))
    return facade._signs


def wide(key, size):
    s = signs()[key]
    return s['w'] / s['h'] * size


def write3(b, key, mat, colour, at, size):
    """A name on any plane: `at(along, up)` gives the corner in space, the name's middle at 0."""
    g = signs()[key]
    k = size / g['h']
    for x0, y0, x1, y1 in g['rects']:
        a, c = (x0 - g['w'] / 2) * k, (x1 - g['w'] / 2) * k
        b.face(mat, [at(a, y0 * k), at(c, y0 * k), at(c, y1 * k), at(a, y1 * k)], colour)


def bar(b, mat, p, q, w, h, colour, ends=True):
    """A squared bar from p to q, `w` across and `h` deep."""
    d = [q[i] - p[i] for i in range(3)]
    n = math.sqrt(sum(v * v for v in d)) or 1
    d = [v / n for v in d]
    flat = math.hypot(d[0], d[2])
    s = (-d[2] / flat, 0, d[0] / flat) if flat > 0.01 else (1, 0, 0)
    u = (s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0])
    if u[1] < 0 or (abs(u[1]) < 1e-6 and u[2] < 0):
        u = tuple(-v for v in u)
        s = tuple(-v for v in s)
    ring = lambda o: [tuple(o[i] + s[i] * a * w / 2 + u[i] * c * h / 2 for i in range(3)) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    lo, hi = ring(p), ring(q)
    # Which way round the ring runs, seen along the bar.
    cross = sum(d[i] * v for i, v in enumerate((s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0])))
    if cross < 0:
        lo, hi = hi, lo
    for k in range(4):
        j = (k + 1) % 4
        b.face(mat, [lo[k], lo[j], hi[j], hi[k]], colour, uv=[(0, 0), ((w, h)[k % 2] / 3, 0), ((w, h)[k % 2] / 3, n / 3), (0, n / 3)])
    if ends:
        b.face(mat, lo[::-1], colour)
        b.face(mat, hi, colour)


class Yard(Site):
    """A level place with an angle of its own: u along, v out toward the front, heights over its floor `y`."""

    def __init__(self, b, solid, ground, origin, angle, detail, y):
        super().__init__(b, solid, ground, origin, angle, detail)
        self.y = y

    def at(self, u, v, h=0.0):
        x, z = self.p(u, v)
        return (x, self.y + h, z)

    def bx(self, mat, u0, u1, v0, v1, h0, h1, colour, skip=(), hard=False):
        c = self.at((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2)
        size = (u1 - u0, h1 - h0, v1 - v0)
        self.b.box(mat, c, size, colour, -self.angle, skip)
        if hard and self.detail == 0:
            self.solid.box('collision', c, size, yaw=-self.angle)

    def hard(self, u0, u1, v0, v1, h0, h1):
        if self.detail == 0:
            self.solid.box('collision', self.at((u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2), (u1 - u0, h1 - h0, v1 - v0), yaw=-self.angle)

    def slab(self, mat, u0, u1, v0, v1, h, colour, down=False, uv=3.0):
        q = [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]
        self.b.face(mat, [self.at(u, v, h) for u, v in (q[::-1] if down else q)], colour, uv=[(u / uv, v / uv) for u, v in (q[::-1] if down else q)])

    def face(self, mat, points, colour, two=False):
        f = [self.at(*p) for p in points]
        self.b.face(mat, f, colour)
        if two:
            self.b.face(mat, f[::-1], colour)

    def post(self, mat, u, v, r, h0, h1, colour, sides=6, top=None):
        x, y, z = self.at(u, v, h0)
        self.b.tube(mat, (x, y, z), r, r if top is None else top, h1 - h0, sides, colour)

    def wall(self, u0, u1, v, face=1, h=0.0):
        """An upright plane looking out to the front (1) or into the building (-1), read from the left."""
        a, c = self.p(u0, v), self.p(u1, v)
        return Wall(self.b, *((a, c) if face > 0 else (c, a)), self.y + h)

    def side(self, v0, v1, u, face=1, h=0.0):
        """The same for a plane running in and out, looking toward greater u (1) or less (-1)."""
        a, c = self.p(u, v0), self.p(u, v1)
        return Wall(self.b, *((c, a) if face > 0 else (a, c)), self.y + h)

    def spot(self, u, v, yaw=0.0, h=0.0):
        """A thing's own place, its front turned `yaw` from the front of the yard."""
        return Spot(self, self.at(u, v, h), -self.angle + yaw)


class Spot:
    """A thing with its own middle: x to its right, z toward its front."""

    def __init__(self, yard, at, yaw):
        self.b, self.solid, self.detail, self.o, self.yaw = yard.b, yard.solid, yard.detail, at, yaw
        self.c, self.s = math.cos(yaw), math.sin(yaw)

    def pt(self, x, y, z):
        return (self.o[0] + x * self.c + z * self.s, self.o[1] + y, self.o[2] - x * self.s + z * self.c)

    def bx(self, mat, x, y, z, w, h, d, colour, skip=()):
        """`y` is the foot of the box."""
        self.b.box(mat, self.pt(x, y + h / 2, z), (w, h, d), colour, self.yaw, skip)

    def bar(self, mat, p, q, w, h, colour):
        bar(self.b, mat, self.pt(*p), self.pt(*q), w, h, colour)

    def rod(self, mat, p, q, r, colour, sides=5):
        limb(self.b, mat, self.pt(*p), self.pt(*q), r, r, colour, sides)

    def quad(self, mat, points, colour):
        self.b.face(mat, [self.pt(*p) for p in points], colour)

    def hard(self, x, y, z, w, h, d):
        if self.detail == 0:
            self.solid.box('collision', self.pt(x, y + h / 2, z), (w, h, d), yaw=self.yaw)

    def wheel(self, x, z, r=0.42, wide=0.24):
        n = (12, 8, 6)[self.detail]
        limb(self.b, 'paint', self.pt(x - wide / 2, r, z), self.pt(x + wide / 2, r, z), r, r, '#1b1c1d', n)
        limb(self.b, 'paint', self.pt(x + wide / 2, r, z), self.pt(x - wide / 2, r, z), r, r, '#1b1c1d', n)
        if self.detail == 0:
            for f in (-1, 1):
                limb(self.b, 'metal', self.pt(x, r, z), self.pt(x + f * (wide / 2 + 0.02), r, z), r * 0.5, r * 0.45, '#a9adb0', 8)

    def wall(self, x0, x1, z, h=0.0):
        a, c = self.pt(x0, 0, z), self.pt(x1, 0, z)
        return Wall(self.b, (a[0], a[2]), (c[0], c[2]), self.o[1] + h)

    def write(self, key, x, y, z, size, colour, mat='panel', back=False):
        """A name on the front (or the back) of the thing."""
        n = -1 if back else 1
        write3(self.b, key, mat, colour, lambda a, h: self.pt(x + a * n, y + h, z), size)


# ---- signs ---------------------------------------------------------------------------------------

def sign(s, u, v, h, keys, size, back, ink='#ffffff', face=1, pad=0.22, w=0.0, deep=0.14, both=False, rods=0.0, mat='panel'):
    """A lit sign hung with its middle at (u, h): one name to a line. `rods`: hung from this far above."""
    keys = [keys] if isinstance(keys, str) else keys
    long = max(w, max(wide(k, size) for k in keys) + pad * 2)
    line = size * 1.75
    high = line * len(keys) + pad * 0.6
    s.bx(mat, u - long / 2, u + long / 2, v - deep / 2, v + deep / 2, h - high / 2, h + high / 2, back)
    if s.detail < 2:
        for f in ((1, -1) if both else (face,)):
            w_ = s.wall(u - long / 2, u + long / 2, v + f * deep / 2, f)
            for k, key in enumerate(keys):
                w_.write(key, w_.length / 2, h + high / 2 - pad * 0.3 - line * (k + 1) + (line - size) / 2, size, 0.012, ink, mat)
    if rods and s.detail == 0:
        for q in (-0.42, 0.42):
            s.post('metal', u + long * q, v, 0.02, h + high / 2, h + rods, '#8f9498', 4)
    return high


def number(b, s, u, v, h, text, size, ink, face=1, mat='panel'):
    """Figures and letters side by side."""
    long = sum(wide(f'glyph{c}', size) for c in text)
    a = -long / 2
    w = s.wall(u - 5, u + 5, v, face)
    for c in text:
        k = wide(f'glyph{c}', size)
        w.write(f'glyph{c}', 5 + a + k / 2, h, size, 0.012, ink, mat)
        a += k


# ---- in the street ------------------------------------------------------------------------------

def lamp(b, x, y, z, toward, detail, high=8.5, reach=2.4, solid=None):
    """A street lamp whose pole bends over into its arm, as all round the airport."""
    c, s = math.cos(toward), math.sin(toward)
    b.tube('metal', (x, y, z), 0.11, 0.075, high - 1.2, (8, 6, 4)[detail], '#9ba1a5', cap=False)
    n = (6, 3, 2)[detail]
    pts = [(x + c * reach * (1 - math.cos(k / n * math.pi / 2)) , y + high - 1.2 + 1.2 * math.sin(k / n * math.pi / 2), z + s * reach * (1 - math.cos(k / n * math.pi / 2))) for k in range(n + 1)]
    for p, q in zip(pts, pts[1:]):
        limb(b, 'metal', p, q, 0.07, 0.06, '#9ba1a5', (6, 5, 4)[detail])
    e = pts[-1]
    yaw = -toward
    b.box('metal', (e[0] + c * 0.35, e[1] + 0.03, e[2] + s * 0.35), (0.8, 0.13, 0.28), '#4b5054', yaw)
    b.box('lamp', (e[0] + c * 0.4, e[1] - 0.05, e[2] + s * 0.4), (0.55, 0.04, 0.2), '#fff6dd', yaw)
    if detail == 0:
        b.box('concrete', (x, y + 0.12, z), (0.5, 0.36, 0.5), '#bdb9b0', yaw)
        if solid:
            solid.box('collision', (x, y + 1.5, z), (0.24, 3, 0.24))


def banner(b, x, y, z, high, colour, detail, lean=0.6, solid=None):
    """A mast with one long flag of a single colour, hanging in folds."""
    b.tube('metal', (x, y, z), 0.06, 0.035, high, (6, 5, 4)[detail], '#c4c8cb')
    top = y + high - 0.15
    drop, wide_ = high * 0.52, high * 0.2
    c, s = math.cos(lean), math.sin(lean)
    rows, cols = (7, 4) if detail == 0 else (3, 2) if detail == 1 else (1, 1)
    def at(i, j):
        t, a = j / rows, i / cols
        out = wide_ * a * (0.35 + 0.65 * math.sin(min(1, t * 1.5) * math.pi / 2))
        fold = 0.16 * math.sin(a * 7 + t * 4.2 + x) * a
        fall = drop * t + a * wide_ * (0.9 - 0.45 * t)
        return (x + 0.05 + c * out - s * fold, top - fall, z + s * out + c * fold)
    for j in range(rows):
        for i in range(cols):
            q = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]
            k = 0.86 + 0.14 * math.sin(i * 2.6 + j)
            b.face('cloth', q, colour, shade=[k] * 4)
    if detail == 0:
        lathe(b, 'metal', x, z, [(0.0, y + high + 0.14), (0.08, y + high + 0.08), (0.08, y + high), (0.0, y + high - 0.04)][::-1], 6, '#d0b060')
        if solid:
            solid.box('collision', (x, y + 1.3, z), (0.2, 2.6, 0.2))


def bollard(b, x, y, z, detail, colour='#8d9195', lit=False):
    if detail == 2:
        return
    b.tube('metal', (x, y, z), 0.09, 0.09, 0.62, 10 if detail == 0 else 5, colour)
    if lit:
        b.tube('lamp', (x, y + 0.62, z), 0.1, 0.13, 0.26, 6, '#fff6dd', cap=False)
        b.tube('metal', (x, y + 0.88, z), 0.16, 0.05, 0.07, 6, colour)


def chain(b, ring, ground, detail, high=0.75, shut=True, lift=0.0):
    """Posts with a chain hanging between them."""
    if detail == 2:
        return
    n = len(ring)
    for k, p in enumerate(ring):
        y = ground(*p) + lift
        b.tube('metal', (p[0], y, p[1]), 0.045, 0.045, high, 6, '#c9c6bb')
        if detail == 0:
            b.tube('metal', (p[0], y + high, p[1]), 0.07, 0.02, 0.1, 6, '#c9a94e')
        if k == n - 1 and not shut:
            break
        q = ring[(k + 1) % n]
        y1 = ground(*q) + lift
        steps = 4 if detail == 0 else 1
        pts = [(p[0] + (q[0] - p[0]) * t, y + (y1 - y) * t + high - 0.08 - 0.72 * t * (1 - t), p[1] + (q[1] - p[1]) * t) for t in (i / steps for i in range(steps + 1))]
        for a, c in zip(pts, pts[1:]):
            limb(b, 'metal', a, c, 0.018, 0.018, '#8b8d8c', 3)


def kerb(b, line, ground, detail, shut=False, high=0.24, thick=0.3, colours=(YELLOW, BLACK), step=1.0, lift=0.0):
    """A kerb painted yellow and black, stone by stone."""
    pts = [*line, line[0]] if shut else list(line)
    k = 0
    for a, c in zip(pts, pts[1:]):
        d = math.dist(a, c)
        n = max(1, round(d / (step * (1, 2, 6)[detail])))
        yaw = math.atan2(-(c[1] - a[1]), c[0] - a[0])
        for i in range(n):
            t = (i + 0.5) / n
            x, z = a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t
            b.box('paint', (x, ground(x, z) + lift + high / 2 - 0.1, z), (d / n + 0.01, high + 0.2, thick), colours[k % len(colours)], yaw, skip=('bottom',))
            k += 1


def stones(b, x, z, r, ground, detail, n=22):
    """A ring of round white stones."""
    if detail == 2:
        return
    for k in range(n if detail == 0 else n // 2):
        a = k * math.tau / (n if detail == 0 else n // 2)
        px, pz, q = x + r * math.cos(a), z + r * math.sin(a), 0.17 + 0.09 * chance(k, x)
        lathe(b, 'stone', px, pz, [(q * 1.1, ground(px, pz) - 0.02), (q * 1.25, ground(px, pz) + q * 0.5), (q * 0.7, ground(px, pz) + q * 1.05), (0.02, ground(px, pz) + q * 1.15)], 7 if detail == 0 else 5, ('#e8e4da', '#cfcbc0', '#dcd8ce')[k % 3])


def bed(b, x, z, r, ground, detail, tones=('#d8452e', '#f0c33a', '#c43a78', '#f2efe6'), seed=0):
    """A round bed of dug earth with rows of small plants."""
    n = (18, 10, 8)[detail]
    y = ground(x, z)
    b.face('foliage', [(x + r * math.cos(-k * math.tau / n), ground(x + r * math.cos(-k * math.tau / n), z + r * math.sin(-k * math.tau / n)) + 0.09, z + r * math.sin(-k * math.tau / n)) for k in range(n)], '#4a3a2b')
    if detail:
        return
    for k in range(int(9 * r * r)):
        a, d = k * 2.39996, r * 0.9 * math.sqrt((k + 0.5) / (9 * r * r))
        px, pz = x + d * math.cos(a), z + d * math.sin(a)
        facade.flowers(b, px, ground(px, pz) + 0.08, pz, 0.16, tones, 4, seed + k)


# ---- for passengers -----------------------------------------------------------------------------

def bench(q, seats=3, colour='#aab0b5'):
    """Steel seats in a row on a beam."""
    w = seats * 0.56
    q.bx('paint', 0, 0.36, 0, w, 0.06, 0.08, '#7d8388')
    for x in (-w * 0.36, w * 0.36):
        q.bx('metal', x, 0, 0, 0.06, 0.38, 0.06, '#7d8388')
        q.bx('metal', x, 0, 0, 0.07, 0.04, 0.56, '#7d8388')
    for k in range(seats):
        x = (k - (seats - 1) / 2) * 0.56
        q.bx('metal', x, 0.42, 0.04, 0.5, 0.035, 0.46, colour)
        q.quad('metal', [(x - 0.25, 0.46, -0.18), (x + 0.25, 0.46, -0.18), (x + 0.25, 0.88, -0.32), (x - 0.25, 0.88, -0.32)], colour)
        q.quad('metal', [(x + 0.25, 0.46, -0.2), (x - 0.25, 0.46, -0.2), (x - 0.25, 0.88, -0.34), (x + 0.25, 0.88, -0.34)], colour)
    if q.detail == 0:
        for x in [(k - seats / 2) * 0.56 for k in range(seats + 1)]:
            q.bx('metal', x, 0.42, 0.02, 0.03, 0.2, 0.36, '#7d8388')
    q.hard(0, 0, -0.05, w, 0.8, 0.55)


def trolley(q, loaded=0, seed=0, nested=False):
    """A baggage trolley, its handle at the back. `nested`: pushed into the next, so its wheels are hidden."""
    c = '#b4bbc0'
    q.bx('metal', 0, 0.2, 0.05, 0.5, 0.03, 0.85, c)
    for x in (-0.25, 0.25):
        q.rod('metal', (x, 0.2, -0.38), (x, 1.02, -0.5), 0.018, c, 3 if nested else 4)
        if not nested:
            q.wheel(x, -0.32, 0.09, 0.05)
    if not nested:
        q.wheel(0, 0.42, 0.08, 0.05)
    q.bar('paint', (-0.27, 1.02, -0.5), (0.27, 1.02, -0.5), 0.05, 0.05, '#2456a5')
    q.bx('metal', 0, 0.72, -0.4, 0.46, 0.18, 0.16, c)
    for k in range(loaded):
        q.bx('paint', 0, 0.24 + k * 0.26, 0.08, 0.44 - k * 0.04, 0.25, 0.66 - k * 0.08, ('#7a1f2b', '#23344f', '#2d2f31', '#3d6a4b', '#8a5a2b')[int(chance(seed, k) * 5) % 5])


def rail(s, line, high=1.0, colour=STEEL, gap=2.0, mids=2, hard=True, thick=0.03, h0=0.0):
    """A tube railing along points (u, v)."""
    b = s.b
    for a, c in zip(line, line[1:]):
        d = math.dist(a, c)
        n = max(1, round(d / (gap * (1, 2, 4)[s.detail])))
        for k in range(n + 1):
            t = k / n
            s.post('metal', a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, thick * 1.15, h0, h0 + high, colour, 6 if s.detail == 0 else 4)
        for m in range(mids + 1 if s.detail == 0 else 1):
            h = h0 + high * (1 - m / (mids + 1))
            limb(b, 'paint', s.at(*a, h), s.at(*c, h), thick, thick, colour, 5 if s.detail == 0 else 3)
        if hard and s.detail == 0:
            ang = math.atan2(c[1] - a[1], c[0] - a[0])
            s.solid.box('collision', s.at((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, h0 + high / 2), (d, high, 0.12), yaw=-(s.angle + ang))


def tape(s, points, colour='#9c1f2e'):
    """Brass posts with a red band between them, for a queue."""
    if s.detail == 2:
        return
    for u, v in points:
        s.post('gilt', u, v, 0.16, 0.0, 0.03, '#c9a24a', 10)
        s.post('gilt', u, v, 0.03, 0.03, 0.95, '#c9a24a', 6)
    for a, c in zip(points, points[1:]):
        bar(s.b, 'cloth', s.at(*a, 0.86), s.at(*c, 0.86), 0.015, 0.06, colour, False)


def bin_(q, colour='#2f7d4a'):
    q.b.tube('paint', q.pt(0, 0, 0), 0.24, 0.28, 0.75, 10 if q.detail == 0 else 6, colour)
    q.b.tube('paint', q.pt(0, 0.75, 0), 0.3, 0.12, 0.16, 10 if q.detail == 0 else 6, '#2b2e30')


def planter(q, w=1.4, seed=0, lists=None):
    """A brick tub with a leafy plant."""
    q.bx('brick', 0, 0, 0, w, 0.5, w, '#ffffff', skip=('bottom',))
    q.bx('render', 0, 0.5, 0, w + 0.12, 0.08, w + 0.12, '#d9d2c4')
    if q.detail < 2:
        o = q.pt(0, 0.58, 0)
        n = 13 if q.detail == 0 else 6
        for k in range(n):
            a, r = k * 2.4 + seed, w * (0.55 + 0.25 * chance(seed, k))
            c, s, h = math.cos(a), math.sin(a), 0.75 + 0.75 * chance(k, seed)
            f = lambda d, y, e: (o[0] + c * d - s * e, o[1] + y, o[2] + s * d + c * e)
            tone = ('#3c6b2c', '#4e8238', '#2f5a28')[k % 3]
            q.b.face('foliage', [f(0, 0, 0.05), f(r * 0.5, h, 0.13), f(r * 0.5, h, -0.13), f(0, 0, -0.05)], tone)
            q.b.face('foliage', [f(r * 0.5, h, 0.13), f(r, h * 0.7, 0.0), f(r * 0.5, h, -0.13)], tone)
    q.hard(0, 0, 0, w, 0.9, w)


def booth(q, w, d, h, back, ink, keys, wall='#e9e6db', size=0.3, roof='#7d8489'):
    """A kiosk with a counter window and its name over it."""
    q.bx('render', 0, 0, 0, w, 1.0, d, wall, skip=('bottom', 'top'))
    q.bx('render', 0, 1.0, -d / 2 + 0.05, w, h - 1.0, 0.1, wall)
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        q.bx('paint', x, 1.0, d / 2 - 0.05, 0.1, h - 1.0, 0.1, '#5a5f63')
        q.quad('clear', [(x, 1.0, d / 2), (x, 1.0, -d / 2), (x, h, -d / 2), (x, h, d / 2)], '#ffffff')
    q.bx('paint', 0, 1.0, d / 2, w + 0.1, 0.06, 0.5, '#b88a5c')
    q.quad('clear', [(-w / 2 + 0.1, 1.35, d / 2 - 0.05), (w / 2 - 0.1, 1.35, d / 2 - 0.05), (w / 2 - 0.1, h, d / 2 - 0.05), (-w / 2 + 0.1, h, d / 2 - 0.05)], '#ffffff')
    if q.detail == 0:
        q.bx('paint', -w * 0.2, 1.06, 0, 0.5, 0.36, 0.05, '#1a1c1e')
        q.bx('panel', -w * 0.2, 1.09, -0.03, 0.44, 0.3, 0.02, '#4f7fb0')
        q.bx('panel', w * 0.18, h - 0.8, -d / 2 + 0.12, w * 0.4, 0.5, 0.03, '#dfe7ea')
        q.bx('panel', 0, h - 0.06, 0, w * 0.6, 0.04, 0.12, '#ffffff')
    q.bx('metal', 0, h, 0, w + 0.5, 0.1, d + 0.6, roof)
    keys = [keys] if isinstance(keys, str) else keys
    high = size * 1.7 * len(keys) + 0.12
    q.bx('panel', 0, h + 0.1, d / 2 + 0.2, w + 0.4, high, 0.12, back)
    if q.detail < 2:
        for k, key in enumerate(keys):
            z = min(size, size * (w + 0.1) / wide(key, size))
            q.write(key, 0, h + 0.1 + high - size * 1.7 * (k + 1) + size * 0.32, d / 2 + 0.275, z, ink)
    q.hard(0, 0, 0, w, h, d)


# ---- on the apron -------------------------------------------------------------------------------

def tug(q, colour='#e3b21a'):
    q.bx('paint', 0, 0.35, 0, 1.5, 0.45, 2.9, colour)
    q.bx('paint', 0, 0.8, 0.85, 1.4, 0.25, 1.1, colour)
    q.bx('paint', 0, 0.8, -0.35, 0.95, 0.3, 0.5, '#24272a')
    q.bx('paint', 0, 1.1, -0.6, 0.95, 0.5, 0.1, '#24272a')
    for x in (-0.68, 0.68):
        for z in (-0.95, 0.95):
            q.wheel(x, z, 0.36, 0.24)
        q.rod('metal', (x * 0.95, 0.8, -1.2), (x * 0.95, 1.95, -1.2), 0.03, INK, 4)
        q.rod('metal', (x * 0.95, 0.9, 0.35), (x * 0.95, 1.95, 0.1), 0.03, INK, 4)
    q.bx('paint', 0, 1.95, -0.55, 1.5, 0.07, 1.5, WHITE)
    q.bx('lamp', 0, 2.02, -0.55, 0.16, 0.14, 0.16, '#ffab2e')
    q.hard(0, 0, 0, 1.6, 1.9, 3)


def cart(q, loaded=True, seed=0):
    """A baggage cart with a roof and curtains tied back."""
    q.bx('metal', 0, 0.42, 0, 1.5, 0.1, 2.6, '#8f9599')
    for x in (-0.62, 0.62):
        for z in (-0.9, 0.9):
            q.wheel(x, z, 0.24, 0.14)
    for x in (-0.72, 0.72):
        for z in (-1.26, 1.26):
            q.bx('metal', x, 0.52, z, 0.05, 1.35, 0.05, '#8f9599')
    q.bx('paint', 0, 1.87, 0, 1.55, 0.06, 2.7, '#2f64a8')
    q.rod('metal', (0, 0.45, 1.3), (0, 0.4, 2.0), 0.035, '#6d7276', 4)
    if loaded:
        for k in range(9):
            a, z, y = (k % 3 - 1) * 0.46, (k // 3 % 3 - 1) * 0.8, 0.52
            q.bx('paint', a, y, z, 0.42, 0.34 + 0.4 * chance(seed, k), 0.66, ('#7a1f2b', '#23344f', '#2d2f31', '#3d6a4b', '#8a5a2b', '#4c3a78')[int(chance(k, seed) * 6) % 6])
    q.hard(0, 0, 0, 1.5, 1.9, 2.7)


def stairs(q, top=3.4, colour=WHITE):
    """Boarding steps on a lorry's frame, climbing toward its front."""
    q.bx('paint', 0, 0.45, 0, 2.1, 0.35, 6.6, colour)
    q.bx('paint', -0.0, 0.8, 2.6, 2.0, 1.25, 1.3, colour)
    q.bx('glass', 0, 1.35, 3.24, 1.7, 0.6, 0.05, '#ffffff')
    for x in (-0.95, 0.95):
        for z in (-2.2, 2.3):
            q.wheel(x, z, 0.44, 0.28)
    n = 14 if q.detail == 0 else 6
    z0, z1 = -4.2, 2.4
    for k in range(n):
        t = (k + 0.5) / n
        q.bx('metal', 0, 0.35 + (top - 0.35) * t, z0 + (z1 - z0) * t, 1.5, 0.05, (z1 - z0) / n + 0.05, '#9da3a7')
    for x in (-0.78, 0.78):
        q.bar('paint', (x, 0.4, z0), (x, top, z1), 0.08, 0.5, colour)
        q.bar('metal', (x, 1.35, z0), (x, top + 1.0, z1), 0.05, 0.05, '#b9bfc4')
        q.bar('metal', (x, top + 1.0, z1), (x, top + 1.0, z1 + 1.6), 0.05, 0.05, '#b9bfc4')
        q.bar('paint', (x, top + 0.45, z1), (x, top + 0.45, z1 + 1.6), 0.05, 0.85, colour)
        for t in (0.1, 0.35, 0.6, 0.85):
            q.bx('metal', x, 0.5 + (top - 0.35) * t, z0 + (z1 - z0) * t, 0.04, 0.9, 0.04, '#b9bfc4')
    q.bx('metal', 0, top - 0.05, z1 + 0.8, 1.6, 0.08, 1.6, '#9da3a7')
    q.bar('metal', (0, 0.8, 0.4), (0, top - 0.3, z1 + 0.6), 0.16, 0.16, '#7d8388')
    q.bar('paint', (0, 1.05, 2.0), (0, 1.55, 0.9), 1.56, 0.3, '#c8102e')
    q.hard(0, 0, -0.6, 2.1, 2.2, 7.4)


def bus(q, long=11.5, colour=WHITE, stripe='#24508f'):
    """The low wide bus that carries passengers to their aircraft."""
    w, h = 2.9, 3.0
    q.bx('paint', 0, 0.32, 0, w, 0.95, long, colour, skip=('bottom',))
    q.bx('glass', 0, 1.27, 0, w - 0.06, 1.15, long - 0.06, '#ffffff', skip=('bottom', 'top'))
    q.bx('paint', 0, 2.42, 0, w, 0.45, long, colour)
    q.bx('paint', 0, 0.75, 0, w + 0.02, 0.14, long + 0.02, stripe, skip=('top', 'bottom'))
    if q.detail < 2:
        for x in (-w / 2, w / 2):
            for z in [-long / 2 + 0.12 + k * (long - 0.24) / 7 for k in range(8)]:
                q.bx('paint', x, 1.27, z, 0.05, 1.15, 0.14, colour)
            for z in (-long * 0.2, long * 0.2):
                q.bx('paint', x, 0.36, z, 0.06, 2.0, 0.06, '#3a3f43')
        for x in (-w / 2 + 0.3, w / 2 - 0.3):
            q.bx('lamp', x, 0.7, long / 2, 0.3, 0.2, 0.06, '#ffffff')
            q.bx('paint', x, 0.7, -long / 2, 0.25, 0.25, 0.06, '#c8102e')
        q.bx('metal', 0, 2.87, -1, 1.7, 0.22, 2.4, '#cfd4d7')
    for x in (-w / 2 + 0.16, w / 2 - 0.16):
        for z in (-long * 0.33, long * 0.34):
            q.wheel(x, z, 0.46, 0.34)
    q.hard(0, 0, 0, w, h, long)


def tanker(q, colour='#c5cace', cab='#1d6b3a'):
    q.bx('metal', 0, 0.55, 0, 2.2, 0.25, 8.4, '#3a3e41')
    q.bx('paint', 0, 0.8, 3.3, 2.35, 1.9, 1.7, cab)
    q.bx('glass', 0, 1.7, 4.14, 2.1, 0.75, 0.05, '#ffffff')
    n = (14, 8, 6)[q.detail]
    limb(q.b, 'metal', q.pt(0, 1.85, -4.0), q.pt(0, 1.85, 2.2), 1.08, 1.08, colour, n)
    limb(q.b, 'metal', q.pt(0, 1.85, 2.2), q.pt(0, 1.85, -4.0), 1.08, 1.08, colour, n)
    q.bx('paint', 0, 1.8, -0.9, 2.2, 0.22, 6.0, '#c8102e')
    q.bx('metal', 0, 2.88, -0.9, 0.7, 0.1, 5.2, '#8d9296')
    for x in (-1.0, 1.0):
        for z in (-3.1, -2.0, 3.1):
            q.wheel(x, z, 0.5, 0.3)
    q.hard(0, 0, 0, 2.4, 2.9, 8.8)


def cone(b, x, y, z, detail):
    if detail == 2:
        return
    b.box('paint', (x, y + 0.02, z), (0.4, 0.05, 0.4), '#d4501e')
    b.tube('paint', (x, y + 0.04, z), 0.14, 0.09, 0.28, 7, '#e8581c', cap=False)
    b.tube('paint', (x, y + 0.32, z), 0.09, 0.075, 0.12, 7, '#f4f2ec', cap=False)
    b.tube('paint', (x, y + 0.44, z), 0.075, 0.03, 0.24, 7, '#e8581c')


def mast(b, x, y, z, detail, high=22.0, solid=None):
    """An apron floodlight mast with its gallery of lamps."""
    b.tube('metal', (x, y, z), 0.34, 0.16, high, (10, 7, 4)[detail], '#c3c8cb')
    b.box('metal', (x, y + high, z), (2.6, 0.14, 2.6), '#9ba1a5')
    if detail < 2:
        for a in range(4):
            c, s = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
            for k in (-0.8, 0.0, 0.8):
                p = (x + c * 1.35 - s * k, y + high + 0.45, z + s * 1.35 + c * k)
                b.box('metal', p, (0.2, 0.5, 0.55), '#4b5054', -a * math.pi / 2)
                b.box('lamp', (p[0] + c * 0.12, p[1] - 0.05, p[2] + s * 0.12), (0.04, 0.38, 0.44), '#fff6dd', -a * math.pi / 2)
            limb(b, 'metal', (x + c * 1.3 - s * 1.3, y + high + 1.0, z + s * 1.3 + c * 1.3), (x + c * 1.3 + s * 1.3, y + high + 1.0, z + s * 1.3 - c * 1.3), 0.03, 0.03, '#9ba1a5', 4)
        b.box('concrete', (x, y + 0.3, z), (1.5, 0.9, 1.5), '#c9c4b8')
    if detail == 0 and solid:
        solid.box('collision', (x, y + 1.5, z), (0.9, 3, 0.9))


def fence(b, solid, line, ground, segments, detail, high=2.3, gap=3.0, keep=1.0, hard=True, skip=()):
    """Chain link on posts with barbed wire above, left open where a road comes through."""
    for a, c in zip(line, line[1:]):
        d = math.dist(a, c)
        wide_ = gap * (1, 2, 4)[detail]
        n = max(1, round(d / wide_))
        for k in range(n):
            p, q = (tuple(a[i] + (c[i] - a[i]) * (k + e) / n for i in (0, 1)) for e in (0, 1))
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if min(clearance(w, segments) for w in (p, q, m)) < keep or any(math.dist(m, g[:2]) < g[2] for g in skip):
                continue
            y0, y1 = ground(*p), ground(*q)
            r = math.dist(p, q)
            f = [(p[0], y0 + 0.05, p[1]), (q[0], y1 + 0.05, q[1]), (q[0], y1 + high, q[1]), (p[0], y0 + high, p[1])]
            b.face('chain', f, '#ffffff', uv=[(0, 0), (r, 0), (r, high), (0, high)])
            if detail < 2:
                b.tube('metal', (p[0], y0 - 0.1, p[1]), 0.045, 0.045, high + 0.55, 5, '#8b9094')
                limb(b, 'metal', f[3], f[2], 0.025, 0.025, '#8b9094', 3)
            if detail == 0:
                for h in (0.18, 0.36):
                    limb(b, 'metal', (p[0], y0 + high + h, p[1]), (q[0], y1 + high + h, q[1]), 0.012, 0.012, '#8b9094', 3)
                if hard:
                    solid.box('collision', (m[0], (y0 + y1) / 2 + high / 2, m[1]), (r, high, 0.1), yaw=math.atan2(-(q[1] - p[1]), q[0] - p[0]))
