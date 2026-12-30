# Boudhanath stupa (बौद्धनाथ).
#
# Measured (OpenStreetMap): the outline of the compound wall and of the three stepped terraces, and
# the terraces' heights, 4, 8 and 10.5 m.
# ESTIMATED from photos (references/commons/boudhanath-*): the dome (31 m across), everything above
# it (the top comes to about 40 m; 36 m is often quoted), every colour, the flags, the niches and
# the prayer wheel openings. The stairs, the gate and the elephants are put on the SOUTH side, which
# the photos do not show the bearing of. NOT SEEN: the other three sides.
import math
from common import Build, chance, inside
from parks import lathe, disc

WALL, TERRACE_1, TERRACE_2, TERRACE_3 = 56688296, 56688295, 235084185, 421288398

WHITE, TRIM, STAIN, OCHRE = '#eeebe2', '#dcd6c8', '#94604e', '#d6ac62'
GILT, DARK_GILT, YELLOW, DARK = '#d8a830', '#a97c22', '#e0a81e', '#241f1c'
RED, GREEN, BLUE, ORANGE = '#b92a2c', '#2f7a4c', '#2456a6', '#e2761e'
FLAGS = [BLUE, '#eceae4', RED, GREEN, '#e8c222']
YAW = math.radians(-9)  # the terraces stand nine degrees off the compass


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


class Frame:
    """Turned with the stupa: u runs east, v south."""

    def __init__(self, x, z, y):
        self.x, self.z, self.y = x, z, y
        self.u = (math.cos(YAW), -math.sin(YAW))
        self.v = (math.sin(YAW), math.cos(YAW))

    def at(self, u, h, v):
        return (self.x + self.u[0] * u + self.v[0] * v, self.y + h, self.z + self.u[1] * u + self.v[1] * v)

    def side(self, k):
        """The frame of one face: 0 south, 1 east, 2 north, 3 west. (across, height, out)"""
        turn = [(1, 0, 0, 1), (0, -1, 1, 0), (-1, 0, 0, -1), (0, 1, -1, 0)][k]
        return lambda a, h, out: self.at(turn[0] * a + turn[1] * out, h, turn[2] * a + turn[3] * out)


def reach(f, ring, k):
    """How far the outline goes along one face's middle line."""
    far = 0
    for step in range(0, 1200):
        d = step * 0.05
        p = f.side(k)(0, 0, d)
        if inside((p[0], p[2]), ring):
            far = d
    return far


def quad(b, mat, pts, colour, **kw):
    b.face(mat, pts, colour, **kw)


def prism(b, mat, f, ring, low, high, side, top):
    """A terrace: upright walls round an outline and a flat floor on it."""
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    cx, cz = middle(pts)
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
    if area > 0:
        pts = pts[::-1]
    for p, q in zip(pts, pts[1:] + pts[:1]):
        b.face(mat, [(p[0], f.y + low, p[1]), (q[0], f.y + low, q[1]), (q[0], f.y + high, q[1]), (p[0], f.y + high, p[1])], side)
        # The cornice at its head.
        b.face(mat, [(p[0], f.y + high, p[1]), (q[0], f.y + high, q[1]), (q[0], f.y + high + 0.25, q[1]), (p[0], f.y + high + 0.25, p[1])], TRIM)
        # The floor, as a fan from the middle, stained where the rain runs.
        b.face(mat, [(cx, f.y + high + 0.02, cz), (p[0], f.y + high + 0.02, p[1]), (q[0], f.y + high + 0.02, q[1])], top, shade=[1.15, 0.92, 0.92])


def chaitya(b, f, u, v, base, size):
    """A small white stupa."""
    x, y, z = f.at(u, base, v)
    b.box('render', (x, y + 0.4 * size, z), (2.4 * size, 0.8 * size, 2.4 * size), WHITE, YAW, skip=('bottom',))
    lathe(b, 'render', x, z, [(1.0 * size, y + 0.8 * size), (1.05 * size, y + 1.4 * size), (0.8 * size, y + 1.9 * size), (0.35 * size, y + 2.2 * size)], 14, WHITE)
    b.box('render', (x, y + 2.45 * size, z), (0.6 * size, 0.5 * size, 0.6 * size), TRIM, YAW)
    lathe(b, 'gilt', x, z, [(0.35 * size, y + 2.7 * size), (0.1 * size, y + 3.5 * size), (0.18 * size, y + 3.6 * size), (0.02, y + 3.9 * size)], 8, GILT)


def stairs(b, f, k, foot, head, low, high, width, detail):
    at = f.side(k)
    n = max(4, int((high - low) / 0.28)) if detail == 0 else 4
    for i in range(n):
        out = foot - (foot - head) * i / n
        h0, h1 = low + (high - low) * i / n, low + (high - low) * (i + 1) / n
        run = (foot - head) / n
        quad(b, 'render', [at(-width / 2, h0, out), at(width / 2, h0, out), at(width / 2, h1, out), at(-width / 2, h1, out)], TRIM)
        quad(b, 'render', [at(-width / 2, h1, out), at(width / 2, h1, out), at(width / 2, h1, out - run), at(-width / 2, h1, out - run)], WHITE)
    for s in (-1, 1):
        a = s * (width / 2 + 0.4)
        quad(b, 'render', [at(a - 0.4, low, foot), at(a + 0.4, low, foot), at(a + 0.4, high + 0.6, head), at(a - 0.4, high + 0.6, head)], WHITE)
        quad(b, 'render', [at(a + s * 0.4, low, foot), at(a + s * 0.4, low, head), at(a + s * 0.4, high + 0.6, head)] if s > 0 else
             [at(a + s * 0.4, low, head), at(a + s * 0.4, low, foot), at(a + s * 0.4, high + 0.6, head)], WHITE)


def dome(b, f, y0, detail):
    sides, rings = [(96, 16), (48, 8), (24, 5)][detail]
    R, H = 15.5, 9.4
    def p(i, j):
        t = j / rings * math.pi / 2 * 0.93
        a = -i * math.tau / sides
        r = R * math.cos(t) ** 0.85
        return (f.x + r * math.cos(a), f.y + y0 + H * math.sin(t) / math.sin(math.pi / 2 * 0.93), f.z + r * math.sin(a))
    for j in range(rings):
        for i in range(sides):
            # The saffron arcs that are thrown over the whitewash, scalloped round the foot.
            h = (j + 0.5) / rings
            arc = 0.3 + 0.34 * abs(math.sin(i / sides * math.pi * 16))
            colour = OCHRE if arc - 0.2 < h < arc else WHITE
            b.face('render', [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], colour)
    return y0 + H, R * math.cos(math.pi / 2 * 0.93) ** 0.85


def eyes(b, f, k, y, half, size=1.0):
    at = f.side(k)
    out = half + 0.03
    def poly(mat, pts, colour, lift=0.0):
        b.face(mat, [at(u * size, y + h * size, out + lift) for u, h in pts], colour)
    for s in (-1, 1):
        c = s * 1.75
        almond = [(c - 1.25, 1.9), (c - 0.55, 1.5), (c + 0.55, 1.5), (c + 1.25, 1.9), (c + 0.5, 2.25), (c - 0.5, 2.25)]
        poly('paint', almond, '#f4f0e6')
        poly('paint', [(c - 0.36, 1.55), (c + 0.36, 1.55), (c + 0.42, 2.05), (c, 2.2), (c - 0.42, 2.05)], BLUE, 0.02)
        poly('paint', [(c - 0.16, 1.7), (c + 0.16, 1.7), (c + 0.16, 2.02), (c - 0.16, 2.02)], DARK, 0.04)
        # The heavy upper lid, half closed, then its line and the brow above.
        poly('gilt', [(c - 1.2, 1.93), (c + 1.2, 1.93), (c + 0.55, 2.27), (c - 0.55, 2.27)], GILT, 0.05)
        poly('paint', [(c - 1.25, 1.88), (c + 1.25, 1.88), (c + 1.2, 1.95), (c - 1.2, 1.95)], DARK, 0.06)
        poly('paint', [(c - 1.35, 1.9), (c - 0.5, 2.25), (c + 0.5, 2.25), (c + 1.35, 1.9), (c + 0.55, 2.45), (c - 0.55, 2.45)], DARK, 0.01)
        poly('paint', [(c - 1.4, 2.6), (c - 0.4, 3.05), (c + 0.6, 3.0), (c + 1.4, 2.5), (c + 0.55, 2.78), (c - 0.4, 2.82)], BLUE, 0.01)
    # The curl for a nose, the one of Nepali figures, and the third eye.
    for u0, h0, u1, h1 in ((-0.3, 1.25, 0.25, 1.38), (0.25, 1.38, 0.34, 0.95), (0.34, 0.95, -0.1, 0.72), (-0.1, 0.72, -0.32, 0.9), (0.02, 0.73, 0.14, 0.3)):
        dx, dh = u1 - u0, h1 - h0
        n = math.hypot(dx, dh)
        wx, wh = -dh / n * 0.08, dx / n * 0.08
        poly('paint', [(u0 - wx, h0 - wh), (u1 - wx, h1 - wh), (u1 + wx, h1 + wh), (u0 + wx, h0 + wh)], RED, 0.02)
    poly('paint', [(-0.18, 2.8), (0, 2.55), (0.18, 2.8), (0, 3.15)], '#f4f0e6', 0.02)


def harmika(b, f, y, detail):
    half = 3.6
    for k in range(4):
        at = f.side(k)
        quad(b, 'gilt', [at(-half, y, half), at(half, y, half), at(half, y + 4.2, half), at(-half, y + 4.2, half)], GILT)
        eyes(b, f, k, y, half)
        # The cloth hung above the eyes: blue, green and a deep red frill.
        for h0, h1, colour, out in ((3.3, 4.0, RED, 0.22), (4.0, 4.25, GREEN, 0.26), (4.25, 4.5, BLUE, 0.3), (4.5, 4.7, YELLOW, 0.3)):
            quad(b, 'cloth', [at(-half - out, y + h0, half + out), at(half + out, y + h0, half + out), at(half + out, y + h1, half + out), at(-half - out, y + h1, half + out)], colour)
    quad(b, 'gilt', [f.at(-half - 0.3, y + 4.7, half + 0.3), f.at(half + 0.3, y + 4.7, half + 0.3), f.at(half + 0.3, y + 4.7, -half - 0.3), f.at(-half - 0.3, y + 4.7, -half - 0.3)], DARK_GILT)
    # The thirteen steps.
    base = y + 4.7
    for i in range(13):
        w = 3.3 - i * 0.165
        h = base + i * 0.62
        for k in range(4):
            at = f.side(k)
            quad(b, 'gilt', [at(-w, h, w), at(w, h, w), at(w - 0.07, h + 0.5, w - 0.07), at(-w + 0.07, h + 0.5, w - 0.07)], GILT)
            quad(b, 'gilt', [at(-w + 0.07, h + 0.5, w - 0.07), at(w - 0.07, h + 0.5, w - 0.07), at(w - 0.165, h + 0.62, w - 0.165), at(-w + 0.165, h + 0.62, w - 0.165)], DARK_GILT)
    top = base + 13 * 0.62
    x, z = f.x, f.z
    sides = 24 if detail == 0 else 12
    lathe(b, 'metal', x, z, [(1.0, f.y + top), (0.9, f.y + top + 0.5)], sides, DARK)
    for h0, h1, colour in ((0.5, 1.5, ORANGE), (1.5, 1.75, '#eceae4'), (1.75, 2.0, BLUE), (2.0, 2.2, RED)):
        lathe(b, 'cloth', x, z, [(2.15, f.y + top + h0), (2.15, f.y + top + h1)], sides, colour)
    lathe(b, 'gilt', x, z, [(2.2, f.y + top + 2.2), (2.3, f.y + top + 2.5), (1.9, f.y + top + 3.2), (1.0, f.y + top + 3.7),
                            (0.45, f.y + top + 3.9), (0.6, f.y + top + 4.3), (0.15, f.y + top + 4.7), (0.3, f.y + top + 5.0), (0.02, f.y + top + 5.5)], sides, GILT)
    return top


def flags(b, f, detail, top):
    """Lines of prayer flags from the crown out to the edge of the lower terrace."""
    step = 0.75 if detail == 0 else 2.4
    for k in range(8):
        for lane in (-1, 1):
            a = k * math.tau / 8 + lane * 0.07 + YAW
            start = (f.x + 1.9 * math.cos(a), f.y + top + 0.9, f.z + 1.9 * math.sin(a))
            end = (f.x + 40 * math.cos(a), f.y + 5.4, f.z + 40 * math.sin(a))
            length = math.dist(start, end)
            n = int(length / step)
            def on(t):
                return (start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t - 3.2 * 4 * t * (1 - t), start[2] + (end[2] - start[2]) * t)
            for i in range(n):
                p, q = on(i / n), on((i + 0.72) / n)
                drop = 0.62
                pts = [p, q, (q[0], q[1] - drop, q[2]), (p[0], p[1] - drop, p[2])]
                b.face('cloth', pts, FLAGS[(i + k) % 5])


def compound(b, solid, f, ring, ground, detail):
    """The white wall with its prayer wheels in little curtained openings, and the gate."""
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    cx, cz = middle(pts)
    south = max(range(len(pts)), key=lambda i: ((pts[i][1] + pts[(i + 1) % len(pts)][1]) / 2))
    for i, (a, c) in enumerate(zip(pts, pts[1:] + pts[:1])):
        length = math.dist(a, c)
        parts = [(0.0, 1.0)]
        if i == south:
            gap = 0.75 / length
            parts = [(0.0, 0.5 - gap), (0.5 + gap, 1.0)]
        for t0, t1 in parts:
            p = (a[0] + (c[0] - a[0]) * t0, a[1] + (c[1] - a[1]) * t0)
            q = (a[0] + (c[0] - a[0]) * t1, a[1] + (c[1] - a[1]) * t1)
            span = math.dist(p, q)
            mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            yaw = math.atan2(-(q[1] - p[1]), q[0] - p[0])
            y = ground(mx, mz)
            b.box('render', (mx, y + 0.95, mz), (span + 0.2, 2.3, 0.7), WHITE, yaw, skip=('bottom',))
            b.box('render', (mx, y + 2.2, mz), (span + 0.3, 0.2, 0.95), TRIM, yaw)
            solid.box('collision', (mx, y + 1.0, mz), (span, 2.4, 0.7), yaw=yaw)
        if detail:
            continue
        # Openings and the little finials, on the outer face.
        u = ((c[0] - a[0]) / length, (c[1] - a[1]) / length)
        out = (-u[1], u[0])
        if (a[0] - cx) * out[0] + (a[1] - cz) * out[1] < 0:
            out = (u[1], -u[0])
        yaw = math.atan2(-u[1], u[0])
        for k in range(int(length / 2.6)):
            t = (k + 0.5) * 2.6 + (length % 2.6) / 2
            if i == south and abs(t - length / 2) < 2.6:
                continue
            x, z = a[0] + u[0] * t, a[1] + u[1] * t
            y = ground(x, z)
            b.box('paint', (x + out[0] * 0.36, y + 1.15, z + out[1] * 0.36), (1.6, 0.75, 0.06), DARK, yaw)
            for j in range(4):
                s = (j - 1.5) * 0.36
                b.box('gilt', (x + u[0] * s + out[0] * 0.4, y + 1.05, z + u[1] * s + out[1] * 0.4), (0.22, 0.45, 0.04), DARK_GILT, yaw)
            b.box('cloth', (x + out[0] * 0.43, y + 1.45, z + out[1] * 0.43), (1.7, 0.28, 0.04), YELLOW, yaw)
            if k % 2 == 0:
                lathe(b, 'render', x, z, [(0.3, y + 2.3), (0.32, y + 2.55), (0.12, y + 2.75), (0.02, y + 3.0)], 8, WHITE)
    # The gate posts and pediment.
    a, c = pts[south], pts[(south + 1) % len(pts)]
    mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
    length = math.dist(a, c)
    u = ((c[0] - a[0]) / length, (c[1] - a[1]) / length)
    yaw = math.atan2(-u[1], u[0])
    y = ground(mx, mz)
    for s in (-1.2, 1.2):
        b.box('render', (mx + u[0] * s, y + 1.9, mz + u[1] * s), (0.7, 3.8, 1.0), WHITE, yaw, skip=('bottom',))
        solid.box('collision', (mx + u[0] * s, y + 1.5, mz + u[1] * s), (0.8, 3.0, 1.0), yaw=yaw)
    # The stone sill of the gate, only to be seen: it would not stop a bike.
    b.box('stone', (mx, y + 0.15, mz), (1.7, 0.34, 0.6), TRIM, yaw, skip=('bottom',))
    b.box('render', (mx, y + 3.95, mz), (3.4, 0.5, 1.1), TRIM, yaw)
    b.box('render', (mx, y + 4.4, mz), (2.2, 0.5, 0.9), WHITE, yaw)
    lathe(b, 'gilt', mx, mz, [(0.35, y + 4.65), (0.1, y + 5.3), (0.02, y + 5.6)], 8, GILT)


def boudha(detail, ground, solid, data, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    wall, one, two, three = ([tuple(p) for p in data['grounds'][str(k)]] for k in (WALL, TERRACE_1, TERRACE_2, TERRACE_3))
    cx, cz = middle(three[:-1])
    f = Frame(cx, cz, ground(cx, cz))
    # The paving inside the wall.
    pts = wall[:-1]
    for p, q in zip(pts, pts[1:] + pts[:1]):
        def lerp(a, t):
            return (cx + (a[0] - cx) * t, cz + (a[1] - cz) * t)
        rings = [0.0, 0.55, 0.7, 0.85, 1.0]
        for t0, t1 in zip(rings[1:], rings[2:]):
            corners = [lerp(p, t0), lerp(q, t0), lerp(q, t1), lerp(p, t1)]
            up = [(x, ground(x, z) + 0.06, z) for x, z in corners]
            area = (up[1][0] - up[0][0]) * (up[2][2] - up[0][2]) - (up[1][2] - up[0][2]) * (up[2][0] - up[0][0])
            b.face('paving', up if area < 0 else up[::-1], '#d5a596', uv=[(v[0] / 1.6, -v[2] / 1.6) for v in (up if area < 0 else up[::-1])])
    compound(b, hard, f, wall, ground, detail)
    for ring, low, high in ((one, -0.8, 4.0), (two, 4.0, 8.0), (three, 8.0, 10.5)):
        prism(b, 'render', f, ring, low, high, WHITE, STAIN)
    # What stops a walker: the foot of the lowest terrace.
    for p, q in zip(one, one[1:]):
        span = math.dist(p, q)
        if span > 0.3:
            hard.box('collision', ((p[0] + q[0]) / 2, f.y + 1.5, (p[1] + q[1]) / 2), (span, 3.4, 0.4), yaw=math.atan2(-(q[1] - p[1]), q[0] - p[0]))
    # The drum under the dome, with its ring of niches.
    sides = [64, 32, 20][detail]
    lathe(b, 'render', cx, cz, [(18.2, f.y + 10.5), (18.2, f.y + 11.3), (17.0, f.y + 11.4), (17.0, f.y + 12.6), (15.8, f.y + 12.7)], sides, WHITE)
    disc(b, 'render', cx, cz, f.y + 12.7, 15.8, sides, TRIM)
    if detail == 0:
        for k in range(108):
            a = k * math.tau / 108
            b.box('paint', (cx + 17.02 * math.cos(a), f.y + 11.95, cz + 17.02 * math.sin(a)), (0.08, 0.6, 0.42), DARK, -a)
    head, _ = dome(b, f, 12.7, detail)
    lathe(b, 'render', cx, cz, [(5.2, f.y + head - 0.6), (5.2, f.y + head + 0.5)], sides, TRIM)
    disc(b, 'render', cx, cz, f.y + head + 0.5, 5.2, sides, WHITE)
    top = harmika(b, f, head + 0.5, detail)
    if detail < 2:
        flags(b, f, detail, top)
    # The steps up the south side, terrace by terrace, and up the dome.
    if detail < 2:
        edge1, edge2, edge3 = reach(f, one, 0), reach(f, two, 0), reach(f, three, 0)
        stairs(b, f, 0, edge1 + 3.4, edge1, 0.0, 4.0, 4.2, detail)
        stairs(b, f, 0, edge2 + 3.2, edge2, 4.0, 8.0, 3.6, detail)
        stairs(b, f, 0, edge3 + 2.0, edge3, 8.0, 10.5, 2.8, detail)
        # Riders on white elephants either side of the lowest stair.
        at = f.side(0)
        for s in (-1, 1):
            x, y, z = at(s * 4.2, 0, edge1 + 3.0)
            b.box('render', (x, y + 0.6, z), (1.6, 1.2, 2.0), WHITE, YAW, skip=('bottom',))
            b.blob('render', (x, y + 1.9, z), 0.85, '#f3f0e8', seed=s + 3, squash=0.8)
            b.blob('render', at(s * 4.2, 2.1, edge1 + 3.8), 0.45, '#f3f0e8', seed=s + 5)
            b.box('render', at(s * 4.2, 1.5, edge1 + 4.15), (0.22, 1.0, 0.22), '#e8e4da', YAW)
            b.box('paint', at(s * 4.2, 2.85, edge1 + 3.0), (0.6, 0.8, 0.45), RED, YAW)
            b.blob('gilt', at(s * 4.2, 3.55, edge1 + 3.0), 0.3, GILT, seed=2, squash=1.1)
    # Small stupas at the corners and by the stair.
    if detail < 2:
        for k in range(4):
            x = reach(f, one, 1) - 4
            u, v = [(1, 1), (1, -1), (-1, -1), (-1, 1)][k]
            chaitya(b, f, u * x * 0.82, v * x * 0.82, 4.0, 1.2)
        for s in (-1, 1):
            chaitya(b, f, s * 11.0, reach(f, one, 0) + 4.5, 0.0, 1.1)
    lists['flocks'].append([round(cx + 4, 1), round(cz + reach(f, one, 0) + 6, 1), 5, 45])
    return b
