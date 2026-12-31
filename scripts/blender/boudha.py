# Boudhanath (बौद्धनाथ): the great stupa on its three stepped terraces, and everything inside the wall.
# The ring of houses round it is in boudha_ring.py.
#
# Measured (OpenStreetMap, cut by scripts/make-boudha.py): the outline and angle of the wall and of the
# three terraces, the drum and the dome's width, the square under the eyes, the first terrace's height.
# The map draws the dome 3 m west of the middle of its terraces; the aerial photos show it in the middle,
# and there it stands here, with the terraces' corners made even.
# ESTIMATED from photos (references/README.md): the second and third terrace (6.1 and 8.2 m; the map's 8 and
# 10.5 m do not fit the photos), the dome (top 20.9 m) and all above it (39.7 m; 36 m is often quoted),
# the small stupas, shrines and beds, colours. The western side is not seen in any photo from the ground.
# A bay of the wall is moved in half a metre at the north gate, to leave the ring path its width.
import json
import math
from common import Build, DATA, chance, inside
from parks import lathe, disc
from temples import Spot, beam, cap, panel
from temples import lathe as turned

WHITE, TRIM, STAIN, OCHRE = '#eeebe2', '#dcd6c8', '#94604e', '#d6ac62'
GILT, DARK_GILT, YELLOW, DARK = '#d8a830', '#a97c22', '#e0a81e', '#241f1c'
RED, GREEN, BLUE, ORANGE = '#b92a2c', '#2f7a4c', '#2456a6', '#e2761e'
FLAGS = [BLUE, '#eceae4', RED, GREEN, '#e8c222']
YAW = math.radians(-9)  # the terraces stand nine degrees off the compass (Swayambhu uses this frame too)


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


def chaitya(b, f, u, v, base, size):
    """A small white stupa."""
    x, y, z = f.at(u, base, v)
    b.box('render', (x, y + 0.4 * size, z), (2.4 * size, 0.8 * size, 2.4 * size), WHITE, YAW, skip=('bottom',))
    lathe(b, 'render', x, z, [(1.0 * size, y + 0.8 * size), (1.05 * size, y + 1.4 * size), (0.8 * size, y + 1.9 * size), (0.35 * size, y + 2.2 * size)], 14, WHITE)
    b.box('render', (x, y + 2.45 * size, z), (0.6 * size, 0.5 * size, 0.6 * size), TRIM, YAW)
    lathe(b, 'gilt', x, z, [(0.35 * size, y + 2.7 * size), (0.1 * size, y + 3.5 * size), (0.18 * size, y + 3.6 * size), (0.02, y + 3.9 * size)], 8, GILT)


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


# ---- Boudhanath ---------------------------------------------------------------------------------------

TURN = math.radians(-9.4)
SHIFT = 3.1  # from the mapped dome to the middle of the mapped terraces, eastwards
# Each terrace is three rectangles laid over one another: half width and half depth of each.
ONE = ((21.0, 39.7), (33.0, 33.2), (40.7, 20.4))
TWO = ((15.6, 30.9), (26.0, 25.6), (31.2, 15.2))
THREE = ((12.2, 24.2), (20.8, 20.6), (24.9, 11.3))
H1, H2, H3 = 4.0, 6.1, 8.2
DRUM, HEAD = 18.9, 20.9
CROWN = 1.2
GATE = -2.1  # where the north gate stands, along the wall
LIME, LIME_OLD = '#efece4', '#d9d2c5'
FLOOR = ('#7d5d50', '#6a564c', '#675950')
SOIL = '#5a4433'


def outlines():
    return json.load(open(f'{DATA}/boudha.json', encoding='utf8'))


def place(data, ground):
    """The stupa's own frame: u east, v south."""
    x, z = data['centre'][0] + SHIFT * math.cos(TURN), data['centre'][1] - SHIFT * math.sin(TURN)
    return Spot(x, z, TURN, ground(x, z))


def cross(t):
    """The outline of a terrace, going round."""
    (a, d), (b, c), (e, g) = t
    q = [(a, d), (a, c), (b, c), (b, g), (e, g)]
    return q + [(x, -z) for x, z in reversed(q)] + [(-x, -z) for x, z in q] + [(-x, z) for x, z in reversed(q)]


def within(t, u, v, grow=0.0):
    return any(abs(u) < a + grow and abs(v) < d + grow for a, d in t)


def tinted(b, mat, points, colours, uv=None):
    """A face with a colour of its own at each corner."""
    from common import linear
    b.face(mat, points, '#ffffff', uv=uv)
    c = b.parts[mat]['c']
    for i, colour in enumerate(colours):
        c[i - len(points)] = (*(linear(colour) if isinstance(colour, str) else colour), 1)


def mix(a, c, t):
    t = max(0.0, min(1.0, t))
    p, q = ([int(k[i:i + 2], 16) for i in (1, 3, 5)] for k in (a, c))
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(p, q))


def wavy(a, seed=0.0):
    """Slow unevenness round a circle, from 0 to 1."""
    return 0.5 + 0.22 * math.sin(a * 3 + seed) + 0.17 * math.sin(a * 7 + seed * 2.3) + 0.11 * math.sin(a * 17 + seed * 5.1)


def to_wall(t, u, v):
    """How far a spot is from the foot of the terrace above."""
    return min(math.hypot(max(0, abs(u) - a), max(0, abs(v) - d)) for a, d in t)


def floors(b, s, level, t, upper, colour, reach, detail):
    """The top of a terrace: old lime and dust on dark plaster, whiter towards the wall above."""
    step = (1.6, 3.2, 9.0)[detail]
    def marks(k):
        edges = sorted({q for p in t for q in (p[k], -p[k])} | {q for p in upper for q in (p[k], -p[k])}) if upper else sorted({q for p in t for q in (p[k], -p[k])})
        out = []
        for a, c in zip(edges, edges[1:]):
            n = max(1, round((c - a) / step))
            out += [a + (c - a) * i / n for i in range(n)]
        return out + [edges[-1]]
    us, vs = marks(0), marks(1)
    def tone(u, v):
        d = to_wall(upper, u, v) if upper else max(0.0, math.hypot(u, v) - DRUM)
        w = 1 - d / reach
        rough = chance(round(u * 3), round(v * 3), level)
        base = mix(colour, '#8f7466' if level < 5 else '#7b6c62', 0.55 * chance(round(u / 3), round(v / 3), 7) + 0.2 * rough)
        return mix(base, LIME_OLD, max(0.0, w) ** 2 * 0.5 * (0.4 + 0.6 * rough))
    for u0, u1 in zip(us, us[1:]):
        for v0, v1 in zip(vs, vs[1:]):
            m = ((u0 + u1) / 2, (v0 + v1) / 2)
            if not within(t, *m) or (upper and within(upper, *m)) or (not upper and math.hypot(*m) < DRUM - 3):
                continue
            q = [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]
            tinted(b, 'concrete', [s.at(u, level, v) for u, v in q], [tone(u, v) for u, v in q], [(u / 3, -v / 3) for u, v in q])


def runs(b, s, level, t, foot, colour, long, seed, detail):
    """Lime washed off the wall above, in streaks that run out over the dark floor. `foot` gives points
    along the wall and the way out."""
    gap = (0.17, 0.42, 1.3)[detail]
    k = 0
    for (p, q, out0, out1) in foot:
        n = max(1, int(math.dist(p, q) / gap))
        for i in range(n):
            k += 1
            r = [chance(seed, k, j) for j in range(5)]
            f = (i + r[0]) / n
            u, v = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
            du, dv = out0[0] + (out1[0] - out0[0]) * f, out0[1] + (out1[1] - out0[1]) * f
            m = math.hypot(du, dv) or 1
            du, dv = du / m, dv / m
            # Some stretches are washed far more than others.
            wash = 0.35 + 0.9 * chance(seed, int(k * gap / 2.6), 9)
            far = long * wash * (0.25 + 0.95 * r[1] ** 1.6)
            while far > 0.4 and not within(t, u + du * (far + 0.1), v + dv * (far + 0.1)):
                far -= 0.3
            if far < 0.4:
                continue
            wide = (0.04 + 0.13 * r[2]) * (1, 1.5, 3.6)[detail]
            su, sv = -dv, du
            lean = (r[3] - 0.5) * 0.25
            tip = mix(colour, LIME_OLD, 0.05)
            mid = mix(colour, LIME, 0.4 + 0.35 * r[4])
            y = level + 0.012 + 0.004 * (k % 3)
            at = lambda d, w: s.at(u + du * d + su * (w + lean * d), y, v + dv * d + sv * (w + lean * d))
            h = far * (0.4 + 0.3 * r[4])
            tinted(b, 'marking', [at(-0.05, -wide), at(-0.05, wide), at(h, wide * 0.8), at(h, -wide * 0.8)], [LIME, LIME, mid, mid])
            if detail == 0:
                tinted(b, 'marking', [at(h, -wide * 0.8), at(h, wide * 0.8), at(far, wide * 0.25), at(far, -wide * 0.25)], [mid, mid, tip, tip])


def wall_feet(t):
    """The walls of a terrace as streaks see them."""
    ring = cross(t)
    out = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        n = (q[0] - p[0], q[1] - p[1])
        o = (-n[1], n[0])
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        if within(t, m[0] + o[0] * 0.01, m[1] + o[1] * 0.01):
            o = (n[1], -n[0])
        length = math.hypot(*o)
        o = (o[0] / length, o[1] / length)
        out.append((p, q, o, o))
    return out


def scarp(b, hard, s, t, low, high, detail):
    """The white walls of one terrace, with a ledge at the foot and a cornice at the head."""
    for p, q, o, _ in wall_feet(t):
        m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        w = Spot(*[s.at(m[0], 0, m[1])[i] for i in (0, 2)], s.yaw + math.atan2(o[0], o[1]), s.base)
        half = math.dist(p, q) / 2
        n = 1 if detail else max(1, round(half * 2 / 2.4))
        for i in range(n):  # rain and old coats of lime: no two lengths of wall quite alike
            a, c = -half + 2 * half * i / n, -half + 2 * half * (i + 1) / n
            shade = 0.95 + 0.05 * chance(i, p[0], p[1])
            b.face('render', [w.at(a, low, 0), w.at(c, low, 0), w.at(c, high, 0), w.at(a, high, 0)], WHITE, shade=[shade * 0.86, shade * 0.88, shade, shade])
        if detail < 2:
            for y0, y1, out in ((high - 0.34, high - 0.2, 0.07), (high - 0.2, high + 0.02, 0.16)) + (((low - 0.02, low + 0.22, 0.1),) if low > 0 else ()):
                b.face('render', [w.at(-half - out, y0, out), w.at(half + out, y0, out), w.at(half + out, y1, out), w.at(-half - out, y1, out)], LIME)
                b.face('render', [w.at(-half - out, y1, out), w.at(half + out, y1, out), w.at(half, y1, 0), w.at(-half, y1, 0)], LIME)
                b.face('render', [w.at(-half, y0, 0), w.at(half, y0, 0), w.at(half + out, y0, out), w.at(-half - out, y0, out)], TRIM)
        if hard is not None:
            hard.face('collision', [w.at(-half, low - 0.4, 0), w.at(half, low - 0.4, 0), w.at(half, high, 0), w.at(-half, high, 0)])


def decks(hard, s, level, t):
    """What one stands on: the three rectangles, cut so that none lies on another."""
    (a, d), (b_, c), (e, g) = t
    for u0, u1, v0, v1 in ((-a, a, -d, -c), (-a, a, c, d), (-b_, b_, -c, -g), (-b_, b_, g, c), (-e, e, -g, g)):
        hard.face('collision', [s.at(u0, level, v1), s.at(u1, level, v1), s.at(u1, level, v0), s.at(u0, level, v0)])


def steps(b, hard, s, half, front, back, low, high, detail, wings=True, posts=False):
    """A flight between two sloping white walls; walked up as a slope."""
    n = max(4, round((high - low) / 0.21)) if detail == 0 else 4 if detail == 1 else 2
    run = (front - back) / n
    for i in range(n):
        h0, h1, v = low + (high - low) * i / n, low + (high - low) * (i + 1) / n, front - run * i
        b.face('render', [s.at(-half, h0, v), s.at(half, h0, v), s.at(half, h1, v), s.at(-half, h1, v)], TRIM)
        b.face('render', [s.at(-half, h1, v), s.at(half, h1, v), s.at(half, h1, v - run), s.at(-half, h1, v - run)], LIME_OLD if i % 3 else '#c8bfb2')
    if wings:
        for side in (-1, 1):
            a, c = side * half, side * (half + 0.55)
            lift = 0.42
            for u, sign in ((a, -side), (c, side)):
                q = [s.at(u, low - 0.1, front + 0.3), s.at(u, low - 0.1, back), s.at(u, high + lift, back), s.at(u, low + lift, front + 0.3)]
                b.face('render', q if sign > 0 else q[::-1], WHITE)
            u0, u1 = min(a, c), max(a, c)
            b.face('render', [s.at(u0, low - 0.1, front + 0.3), s.at(u1, low - 0.1, front + 0.3), s.at(u1, low + lift, front + 0.3), s.at(u0, low + lift, front + 0.3)], WHITE)
            b.face('render', [s.at(u0, low + lift, front + 0.3), s.at(u1, low + lift, front + 0.3), s.at(u1, high + lift, back), s.at(u0, high + lift, back)], LIME)
            b.face('render', [s.at(u0, high + lift, back), s.at(u1, high + lift, back), s.at(u1, high, back - 0.5), s.at(u0, high, back - 0.5)], LIME)
            if posts and detail < 2:  # a white block with a rounded cap at the foot, as beside every flight
                m = (a + c) / 2
                s.box(b, 'render', m, low + 0.45, front + 0.5, 0.85, 1.0, 0.85, WHITE, skip=('bottom',))
                s.box(b, 'render', m, low + 0.99, front + 0.5, 1.0, 0.12, 1.0, LIME)
                turned(b, 'render', s.at(m, low + 1.05, front + 0.5), [(0.4, 0), (0.36, 0.16), (0.16, 0.3), (0.0, 0.42)], 8, LIME)
    if hard is not None:
        hard.face('collision', [s.at(-half, low - 0.05, front + 0.1), s.at(half, low - 0.05, front + 0.1), s.at(half, high, back), s.at(-half, high, back)])
        for side in (-1, 1):
            u = side * (half + 0.27)
            hard.face('collision', [s.at(u, low - 0.1, front + 0.3), s.at(u, low - 0.1, back), s.at(u, high + 0.45, back), s.at(u, low + 0.45, front + 0.3)])


def buddha(b, w, u, y, v, k, detail, mat='gilt', colour=GILT):
    """A seated figure a hand high: knees, body, head."""
    b.face(mat, [w.at(u - 0.2 * k, y, v), w.at(u + 0.2 * k, y, v), w.at(u + 0.17 * k, y + 0.12 * k, v), w.at(u + 0.09 * k, y + 0.15 * k, v), w.at(u + 0.11 * k, y + 0.34 * k, v), w.at(u + 0.03 * k, y + 0.38 * k, v),
                 w.at(u - 0.03 * k, y + 0.38 * k, v), w.at(u - 0.11 * k, y + 0.34 * k, v), w.at(u - 0.09 * k, y + 0.15 * k, v), w.at(u - 0.17 * k, y + 0.12 * k, v)], colour)
    b.face(mat, [w.at(u + 0.07 * k * math.cos(i * math.tau / 6), y + 0.46 * k + 0.09 * k * math.sin(i * math.tau / 6), v + 0.01) for i in range(6)], colour)


def drum(b, hard, s, detail):
    """The round foot of the dome in two steps, with its ring of 108 small Amitabhas."""
    n = (108, 54, 27)[detail]
    c = s.at(0, 0, 0)
    turned(b, 'render', c, [(DRUM, H3 - 0.05), (DRUM, H3 + 0.12), (DRUM - 0.12, H3 + 0.2), (DRUM - 0.12, 9.35), (DRUM + 0.04, 9.42), (DRUM + 0.04, 9.6)], n, WHITE)
    turned(b, 'render', c, [(DRUM + 0.04, 9.6), (17.75, 9.68), (17.75, 9.86), (17.4, 9.92)], n, LIME)
    turned(b, 'render', c, [(17.4, 9.92), (17.4, 10.98)], n, '#e4ded2')
    turned(b, 'render', c, [(17.4, 10.98), (17.8, 11.04), (17.8, 11.24), (17.45, 11.3), (16.7, 11.42)], n, WHITE)
    if detail == 0:
        # a row of painted lotus points along the first step, and one under the niches
        for k in range(144):
            a = k * math.tau / 144
            w = Spot(c[0], c[2], a, s.base)
            b.face('render', [w.at(-0.36, 9.34, DRUM - 0.1), w.at(0.36, 9.34, DRUM - 0.1), w.at(0, 8.98, DRUM - 0.09)][::-1], '#d8a493')
    if detail < 2:
        for k in range(108):
            w = Spot(c[0], c[2], s.yaw + (k + 0.5) * math.tau / 108, s.base)
            w.box(b, 'dark', 0, 10.45, 17.38, 0.46, 0.66, 0.06, '#1c1714', skip=('back', 'top', 'bottom', 'left', 'right'))
            if detail == 0:
                for side in (-1, 1):
                    w.box(b, 'render', side * 0.31, 10.45, 17.44, 0.13, 0.8, 0.18, LIME, skip=('back', 'bottom'))
                w.box(b, 'render', 0, 10.86, 17.46, 0.82, 0.12, 0.24, LIME, skip=('back',))
                buddha(b, w, 0, 10.14, 17.43, 1.0, detail, 'stone', '#8f8674' if k % 4 else GILT)
    if hard is not None:
        for k in range(24):
            w = Spot(c[0], c[2], s.yaw + k * math.tau / 24, s.base)
            half = DRUM * math.tan(math.pi / 24)
            hard.face('collision', [w.at(-half, H3 - 0.3, DRUM), w.at(half, H3 - 0.3, DRUM), w.at(half * 0.6, 13.0, 16.6 * 0.95), w.at(-half * 0.6, 13.0, 16.6 * 0.95)])


PETALS = 16


def washed(a, t):
    """The colour of the dome: whitewash, with saffron water thrown over it in a lotus of sixteen petals,
    which has run down between them. `a` goes round it, `t` from its foot (0) to its head (1)."""
    x = a * PETALS / math.tau
    f = abs((x % 1.0) - 0.5) * 2  # 0 in the middle of a petal, 1 where two meet
    which = math.floor(x)
    own = chance(which % PETALS, 3)
    arc = 0.30 + 0.17 * math.sqrt(max(0.0, 1 - f * f)) + 0.03 * (own - 0.5)
    fine = 0.5 + 0.5 * math.sin(a * 131 + 3 * math.sin(a * 37)) * math.sin(a * 53 + 1.3)
    # The band over each petal, sharp below and fading upwards in runs.
    up = (t - arc) / (0.10 + 0.16 * fine)
    band = (1 - up) if 0 <= up <= 1 else max(0.0, 1 + (t - arc) / 0.025)
    # Where petals meet the water ran on down to the foot.
    drip = max(0.0, 1 - (1 - f) / (0.10 + 0.07 * fine)) * (0.55 + 0.45 * chance(which % PETALS, 8)) if t < arc + 0.05 else 0
    streak = 0.22 * max(0.0, fine - 0.55) * (1 - t)
    w = max(0.85 * band * (0.65 + 0.35 * fine), 0.8 * drip) + streak
    base = mix('#f1efe8', '#ded8c9', 0.6 * wavy(a, 2.0) * (1 - 0.6 * t))
    return mix(base, '#c98f3e' if own > 0.4 else '#c58a48', min(0.9, w))


def dome_of(b, s, detail):
    sides, rings = ((224, 34), (96, 14), (40, 7))[detail]
    c = s.at(0, 0, 0)
    foot, base, top = 16.7, 11.42, HEAD
    rise = top - base
    big = (foot * foot + rise * rise) / (2 * rise)  # a cap of a sphere, a little fuller at the foot
    full = math.asin(foot / big)
    def p(i, j):
        t = j / rings
        e = full * (1 - t * 0.86)
        r = big * math.sin(e) * (1 + 0.035 * math.sin(math.pi * min(1, t * 1.6)) if t < 0.625 else 1)
        a = -i * math.tau / sides
        return (c[0] + r * math.cos(a), s.base + base + big * math.cos(e) - (big - rise), c[2] + r * math.sin(a))
    tones = [[washed(i * math.tau / sides, j / rings) for i in range(sides)] for j in range(rings + 1)]
    for j in range(rings):
        for i in range(sides):
            k = (i + 1) % sides
            tinted(b, 'render', [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], [tones[j][i], tones[j][k], tones[j + 1][k], tones[j + 1][i]],
                   uv=[(i / 2, j / 4), ((i + 1) / 2, j / 4), ((i + 1) / 2, (j + 1) / 4), (i / 2, (j + 1) / 4)])
    b.face('render', [p(i, rings) for i in range(sides)], '#e6e0d2')
    if detail == 2:
        return
    # Up the north side a narrow ladder of steps, for those who throw the whitewash.
    w = s.turned(2)
    n = 44 if detail == 0 else 12
    pts = []
    for i in range(n + 1):
        e = full * (1 - i / n * 0.84)
        pts.append((big * math.sin(e) * 1.02 + 0.06, base + big * math.cos(e) - (big - rise) + 0.05))
    for i, ((v0, y0), (v1, y1)) in enumerate(zip(pts, pts[1:])):
        b.face('render', [w.at(-0.62, y0, v0), w.at(0.62, y0, v0), w.at(0.62, y1, v0), w.at(-0.62, y1, v0)], '#bdb5a6')
        b.face('render', [w.at(-0.62, y1, v0), w.at(0.62, y1, v0), w.at(0.62, y1, v1), w.at(-0.62, y1, v1)], LIME)


def torana(b, w, y, v, k, detail):
    """A gilt niche with its arch, one on each side at the foot of a dome."""
    w.box(b, 'gilt', 0, y + 0.12 * k, v, 1.5 * k, 0.24 * k, 0.7 * k, DARK_GILT)
    for side in (-1, 1):
        w.box(b, 'gilt', side * 0.52 * k, y + 0.85 * k, v, 0.26 * k, 1.25 * k, 0.55 * k, GILT, skip=('bottom', 'top'))
    w.box(b, 'dark', 0, y + 0.8 * k, v + 0.1 * k, 0.8 * k, 1.15 * k, 0.05, '#1c1714')
    if detail == 0:
        buddha(b, w, 0, y + 0.34 * k, v + 0.16 * k, 1.7 * k, detail)
    w.box(b, 'gilt', 0, y + 1.52 * k, v, 1.7 * k, 0.14 * k, 0.75 * k, DARK_GILT)
    arc = [w.at(0.72 * k * math.cos(i * math.pi / 8), y + 1.58 * k + 0.62 * k * math.sin(i * math.pi / 8), v + 0.2 * k) for i in range(9)]
    b.face('gilt', arc, GILT)
    b.face('gilt', arc[::-1], GILT)
    turned(b, 'gilt', w.at(0, y + 2.15 * k, v + 0.1 * k), [(0.14 * k, 0), (0.08 * k, 0.12 * k), (0.12 * k, 0.2 * k), (0.0, 0.5 * k)], 6, GILT)


def curve(points, wide, taper=True):
    """A brush stroke through points: a list of flat quads."""
    out = []
    n = len(points)
    edge = []
    for i, p in enumerate(points):
        a, c = points[max(0, i - 1)], points[min(n - 1, i + 1)]
        d = math.hypot(c[0] - a[0], c[1] - a[1]) or 1
        w = wide * (math.sin(math.pi * (0.08 + 0.84 * i / (n - 1))) if taper else 1) / 2
        o = (-(c[1] - a[1]) / d * w, (c[0] - a[0]) / d * w)
        edge.append(((p[0] - o[0], p[1] - o[1]), (p[0] + o[0], p[1] + o[1])))
    for (p0, p1), (q0, q1) in zip(edge, edge[1:]):
        out.append([p0, q0, q1, p1])
    return out


def gaze(b, w, y, out, k, detail, plain=False):
    """The Buddha's eyes: long lids, blue irises, brows and the curl between them, the Nepali figure one."""
    n = 16 if detail == 0 else 6
    def put(mat, pts, colour, lift):
        b.face(mat, [w.at(u * k, y + h * k, out + lift) for u, h in pts], colour)
    ink = '#1d1a22'
    for side in (-1, 1):
        c = side * 1.72
        lid = lambda t: 0.40 * (1 - t * t) ** 0.8 - 0.05 * t * side * 0.8
        low = lambda t: -0.27 * (1 - t * t) ** 1.1 - 0.05 * t * side * 0.8
        xs = [-1 + 2 * i / n for i in range(n + 1)]
        up, down = [(c + 1.28 * t, lid(t)) for t in xs], [(c + 1.28 * t, low(t)) for t in xs]
        put('paint', down + up[::-1][1:-1], '#f6f3ec', 0.0)
        r = 0.36
        m = 16 if detail == 0 else 8
        clip = lambda x, h: (x, min(h, lid((x - c) / 1.28) - 0.02))
        put('paint', [clip(c + r * math.cos(i * math.tau / m), 0.06 + r * math.sin(i * math.tau / m)) for i in range(m)], '#3c78bd', 0.012)
        put('paint', [clip(c + 0.26 * math.cos(i * math.tau / m), 0.06 + 0.26 * math.sin(i * math.tau / m)) for i in range(m)], '#7fb2e0', 0.02)
        put('paint', [clip(c + 0.15 * math.cos(i * math.tau / m), 0.08 + 0.15 * math.sin(i * math.tau / m)) for i in range(m)], '#14141a', 0.028)
        for pts, wide, colour, lift in ((up, 0.12, ink, 0.036), (down, 0.05, '#b3282c', 0.034), ([(x, h + 0.13) for x, h in up], 0.055, '#b3282c', 0.03)):
            for q in curve(pts, wide):
                put('paint', q, colour, lift)
        # brow: starts beside the nose, swings up and out, and curls at its end
        brow = [(side * (0.34 + 2.75 * t), 0.52 + 0.62 * math.sin(math.pi * min(1, 0.16 + t * 0.78)) - 0.26 * t) for t in (i / n for i in range(n + 1))]
        for q in curve(brow, 0.24):
            put('paint', q if side > 0 else q, '#24407a', 0.014)
    # the curl
    curl = [(0.02 + (0.05 + 0.25 * t) * math.cos(4.2 * t * math.pi / 2 + 2.6), 0.02 + (0.05 + 0.25 * t) * math.sin(4.2 * t * math.pi / 2 + 2.6)) for t in (i / (n + 4) for i in range(n + 5))]
    curl += [(0.10, -0.42), (0.04, -0.62), (0.0, -0.86)]
    for q in curve(curl, 0.2, False):
        put('paint', q, '#f4f0e6', 0.012)
    for q in curve(curl, 0.09, False):
        put('paint', q, '#b3282c', 0.02)
    m = 10
    put('paint', [(0.17 * math.cos(i * math.tau / m), 1.02 + 0.24 * math.sin(i * math.tau / m)) for i in range(m)], '#f4f0e6', 0.016)
    put('paint', [(0.1 * math.cos(i * math.tau / m), 0.99 + 0.15 * math.sin(i * math.tau / m)) for i in range(m)], '#2c62a8', 0.024)


def plated(b, w, a0, a1, y0, out0, y1, out1, n, seed, tone=GILT, squeeze=None):
    """A gilt face beaten out of sheets, each catching the light a little differently."""
    b0, b1 = squeeze or (a0, a1)
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        k = 0.82 + 0.28 * chance(seed, i)
        b.face('gilt', [w.at(a0 + (a1 - a0) * t0, y0, out0), w.at(a0 + (a1 - a0) * t1, y0, out0), w.at(b0 + (b1 - b0) * t1, y1, out1), w.at(b0 + (b1 - b0) * t0, y1, out1)], tone, shade=[k * 0.94, k * 0.94, k, k])


def crown_of(b, s, detail):
    """The square with the eyes, its cloth, the thirteen steps and the gilt umbrella."""
    half, y0, y1 = 3.55, 19.7, 24.3
    before = {name: len(p['v']) for name, p in b.parts.items()}
    for k in range(4):
        w = s.turned(k)
        rows = 5 if detail == 0 else 1
        for j in range(rows):
            plated(b, w, -half, half, y0 + (y1 - y0) * j / rows, half, y0 + (y1 - y0) * (j + 1) / rows, half, 7 if detail == 0 else 1, k * 10 + j)
        gaze(b, w, 21.72, half + 0.03, 0.98, detail)
        if detail == 0:  # joints between the sheets
            for j in range(1, 5):
                w.box(b, 'gilt', 0, y0 + 0.8 * j, half, half * 2, 0.025, 0.02, DARK_GILT, skip=('back',))
        # The cloth over the brows: a pleated red valance under blue, yellow and green bands.
        n = (44, 10, 1)[detail]
        flare = lambda h: half + 0.16 + (24.35 - h) * 0.22
        for i in range(n):
            a = lambda t, h: -flare(h) + 2 * flare(h) * t
            t0, t1, tm = i / n, (i + 1) / n, (i + 0.5) / n
            fold = 0.1 if detail == 0 else 0
            sag = 0.10 * chance(k, i, 4) if detail == 0 else 0
            lo, hi = 22.78 - sag, 23.72
            red = '#c2261f' if i % 2 else '#b01f1c'
            if n == 1:
                b.face('cloth', [w.at(a(0, lo), lo, flare(lo)), w.at(a(1, lo), lo, flare(lo)), w.at(a(1, hi), hi, flare(hi)), w.at(a(0, hi), hi, flare(hi))], red)
            else:
                b.face('cloth', [w.at(a(t0, lo), lo, flare(lo)), w.at(a(tm, lo), lo, flare(lo) + fold), w.at(a(tm, hi), hi, flare(hi)), w.at(a(t0, hi), hi, flare(hi))], red)
                b.face('cloth', [w.at(a(tm, lo), lo, flare(lo) + fold), w.at(a(t1, lo), lo, flare(lo)), w.at(a(t1, hi), hi, flare(hi)), w.at(a(tm, hi), hi, flare(hi))], '#8f1716' if i % 2 else '#a11b19')
        for lo, hi, colour in ((23.72, 23.92, '#2f7a3c'), (23.92, 24.08, '#e2b321'), (24.08, 24.3, '#274c9c')):
            b.face('cloth', [w.at(-flare(lo), lo, flare(lo)), w.at(flare(lo), lo, flare(lo)), w.at(flare(hi), hi, flare(hi)), w.at(-flare(hi), hi, flare(hi))], colour)
        b.face('gilt', [w.at(-half - 0.18, 24.3, half + 0.18), w.at(half + 0.18, 24.3, half + 0.18), w.at(3.2, 24.42, 3.2), w.at(-3.2, 24.42, 3.2)], DARK_GILT)
        # thirteen steps to enlightenment
        for i in range(13):
            r0, r1 = 3.35 - i * 0.158, 3.35 - (i + 1) * 0.158
            h = 24.36 + i * 0.59
            if detail == 2:
                if i % 3 == 0:
                    e = min(12, i + 3)
                    b.face('gilt', [w.at(-r0, h, r0), w.at(r0, h, r0), w.at(3.35 - e * 0.158, 24.36 + e * 0.59, 3.35 - e * 0.158), w.at(-3.35 + e * 0.158, 24.36 + e * 0.59, 3.35 - e * 0.158)], GILT if i % 2 else '#c89a2c')
                continue
            plated(b, w, -r0, r0, h, r0, h + 0.47, r0 - 0.03, (8 - i // 3) if detail == 0 else 1, 100 + k * 20 + i, squeeze=(-r0 + 0.03, r0 - 0.03))
            w.box(b, 'gilt', 0, h + 0.5, r0 - 0.05, r0 * 2 + 0.06, 0.07, 0.16, '#e6bd4c', skip=('back', 'bottom'))
            b.face('gilt', [w.at(-r0, h + 0.53, r0), w.at(r0, h + 0.53, r0), w.at(r1, h + 0.59, r1), w.at(-r1, h + 0.59, r1)], DARK_GILT)
    top = 24.36 + 13 * 0.59  # 32.03
    c = lambda h: s.at(0, h, 0)
    sides = (28, 14, 8)[detail]
    # The lotus neck, dark with age, on which all the lines of flags are tied.
    turned(b, 'metal', c(0), [(1.35, top - 0.05), (1.45, top + 0.12), (1.0, top + 0.22), (0.95, top + 0.45), (1.5, top + 0.62), (1.5, top + 0.8), (1.1, top + 0.9)], sides, '#5b4626')
    # The drum wrapped in saffron cloth, slung in folds; then the bands and the umbrella's gilt rim.
    r = 1.98
    for i in range(sides):
        a0, a1 = i * math.tau / sides, (i + 1) * math.tau / sides
        dip = lambda a: 0.26 * abs(math.sin(a * 2)) + 0.1 * math.sin(a * 5)
        pt = lambda a, q, h: s.at(q * math.sin(a), h, q * math.cos(a))
        lo = top + 0.72
        b.face('cloth', [pt(a0, r + 0.06, lo - dip(a0)), pt(a1, r + 0.06, lo - dip(a1)), pt(a1, r, lo + 0.95), pt(a0, r, lo + 0.95)], '#e8801c' if i % 2 else '#d96f14')
        for h0, h1, colour in ((0.95, 1.13, '#f0ece2'), (1.13, 1.42, '#2b50a4'), (1.42, 1.56, '#f0ece2'), (1.56, 1.72, '#c02a2a')):
            b.face('cloth', [pt(a0, r + 0.02, lo + h0), pt(a1, r + 0.02, lo + h0), pt(a1, r + 0.05, lo + h1), pt(a0, r + 0.05, lo + h1)], colour)
    y = top + 2.44  # 34.47
    b.face('gilt', [s.at((r + 0.05) * math.sin(-i * math.tau / sides), y, (r + 0.05) * math.cos(-i * math.tau / sides)) for i in range(sides)], DARK_GILT)
    turned(b, 'gilt', c(y), [(2.02, -0.02), (2.26, 0.04), (2.3, 0.2), (2.16, 0.3), (2.28, 0.44), (2.34, 0.62), (2.2, 0.72), (2.3, 0.86), (2.36, 1.02), (2.1, 1.1), (1.5, 1.3), (1.35, 1.38), (1.38, 1.5), (0.7, 1.72), (0.55, 1.8)], sides, GILT)
    if detail == 0:  # the pierced fringe of the umbrella and a lotus crest round its rim
        for i in range(56):
            w = Spot(c(0)[0], c(0)[2], i * math.tau / 56, s.base)
            b.face('gilt', [w.at(-0.11, y + 0.02, 2.29), w.at(0.11, y + 0.02, 2.29), w.at(0, y - 0.24, 2.3)][::-1], '#e6bd4c')
            b.face('gilt', [w.at(-0.13, y + 1.0, 2.36), w.at(0.13, y + 1.0, 2.36), w.at(0, y + 1.32, 2.34)], '#e6bd4c')
            w.box(b, 'gilt', 0, y + 0.52, 2.31, 0.09, 0.14, 0.05, DARK_GILT, skip=('back',))
    # The open frame of four rods round the last finial.
    turned(b, 'gilt', c(y + 1.7), [(0.62, 0), (0.7, 0.14), (0.42, 0.3), (0.52, 0.52), (0.3, 0.75), (0.2, 0.86), (0.28, 1.0), (0.1, 1.2), (0.16, 1.4), (0.04, 1.75), (0.0, 1.9)], (12, 8, 5)[detail], GILT)
    if detail < 2:
        for k in range(4):
            a = k * math.pi / 2 + math.pi / 4
            foot = s.at(1.42 * math.sin(a), y + 1.42, 1.42 * math.cos(a))
            beam(b, 'gilt', foot, s.at(0.2 * math.sin(a), y + 4.1, 0.2 * math.cos(a)), 0.1, GILT)
            nxt = a + math.pi / 2
            for t in (0.5, 0.78):
                q = 1.42 + (0.2 - 1.42) * t
                h = y + 1.42 + 2.68 * t
                beam(b, 'gilt', s.at(q * math.sin(a), h, q * math.cos(a)), s.at(q * math.sin(nxt), h, q * math.cos(nxt)), 0.06, GILT)
    turned(b, 'gilt', c(y + 4.05), [(0.28, 0), (0.34, 0.1), (0.14, 0.24), (0.24, 0.42), (0.1, 0.62), (0.14, 0.74), (0.02, 1.15), (0.0, 1.2)], (10, 6, 4)[detail], GILT)
    # Drawn 18.8 m high; the photos make it a fifth larger every way.
    foot = s.at(0, 20.4, 0)
    for name, p in b.parts.items():
        for i in range(before.get(name, 0), len(p['v'])):
            p['v'][i] = tuple(foot[k] + (p['v'][i][k] - foot[k]) * CROWN for k in range(3))
    return 20.4 + (top + 0.7 - 20.4) * CROWN


def strings(b, s, tie, detail):
    """Lines of prayer flags from the neck out to the corners of the lowest terrace, and a few to its sides."""
    lines = []
    for k in range(4):
        w = s.turned(k)
        spread = ((21.6, 38.2), (25.0, 35.6), (28.6, 33.6), (32.2, 31.4), (35.0, 27.8), (38.6, 21.4))
        for i, (u, v) in enumerate(spread):
            lines.append((w.at(1.0, tie, 1.0), w.at(u, H1 + 2.2, v), i + k))
    for u in (-9.0, 9.0):  # and two bundles over the east court
        for i in range(2):
            lines.append((s.at(1.4, tie, u * 0.05), s.at(40.0, H1 + 2.2, u + i * 1.6), i + 2))
    step, long, drop = ((0.62, 0.5, 0.46), (1.6, 1.25, 0.5), (4.2, 3.3, 0.55))[detail]
    for p, q, seed in lines:
        length = math.dist(p, q)
        n = int(length / step)
        sag = 4.4 + 0.8 * chance(seed, 5)
        at = lambda t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t)
        if detail == 0:
            m = 14
            for i in range(m):
                beam(b, 'cloth', at(i / m), at((i + 1) / m), 0.03, '#d8d2c4', sides=(0, 2))
        for i in range(n):
            a, c = at(i / n), at(i / n + long / length)
            lean = 0.16 * (chance(i, seed) - 0.5)
            b.face('cloth', [(a[0] + lean, a[1] - drop, a[2] - lean), (c[0] + lean, c[1] - drop, c[2] - lean), c, a], FLAGS[(i + seed) % 5], shade=[0.92, 0.92, 1, 1])
        if detail < 2:  # the post the line ends on
            b.tube('metal', (q[0], q[1] - 2.2, q[2]), 0.05, 0.04, 2.3, 5, '#6d675e')


def chorten(b, hard, s, u, v, base, k, detail, spire='gilt', plinth=None, eyes_=False):
    """A white stupa: stepped square foot, round body, square neck and spire."""
    w = Spot(*[s.at(u, 0, v)[i] for i in (0, 2)], s.yaw, s.base + base)
    y = 0.0
    for half, h in plinth or ((1.5, 0.32), (1.32, 0.95), (1.42, 0.14), (1.12, 0.24)):
        w.box(b, 'render', 0, (y + h / 2) * k, 0, half * 2 * k, h * k, half * 2 * k, WHITE if h > 0.2 else LIME, skip=('bottom',))
        y += h
    n = (20, 12, 6)[detail]
    at = lambda h: w.at(0, h * k, 0)
    turned(b, 'render', at(y), [(q * k, h * k) for q, h in ((1.02, 0), (1.04, 0.12), (0.92, 0.18), (0.94, 0.3), (0.82, 0.36), (0.9, 0.75), (0.88, 1.0), (0.7, 1.32), (0.4, 1.5), (0.0, 1.55))], n, WHITE)
    y += 1.48
    w.box(b, 'render', 0, (y + 0.2) * k, 0, 0.62 * k, 0.46 * k, 0.62 * k, LIME, skip=('bottom',))
    if eyes_ and detail < 2:
        for q in range(4):
            gaze(b, w.turned(q), (y + 0.2) * k, 0.315 * k, 0.085 * k, 1)
    y += 0.43
    if spire == 'gilt':
        for i in range(7 if detail == 0 else 3):
            t = i / (7 if detail == 0 else 3)
            turned(b, 'gilt', at(y), [(q * k, h * k) for q, h in ((0.36 - 0.26 * t, 1.15 * t), (0.38 - 0.26 * t, 1.15 * t + 0.06), (0.3 - 0.26 * t, 1.15 * (t + (0.14 if detail == 0 else 0.33))))], 10 if detail == 0 else 6, GILT)
        turned(b, 'gilt', at(y + 1.12), [(q * k, h * k) for q, h in ((0.2, 0), (0.22, 0.05), (0.06, 0.14), (0.1, 0.24), (0.0, 0.45))], 8 if detail == 0 else 4, GILT)
    else:
        turned(b, 'render', at(y), [(q * k, h * k) for q, h in ((0.44, 0), (0.46, 0.08), (0.3, 0.16), (0.32, 0.3), (0.18, 0.42), (0.2, 0.52), (0.02, 0.8))], 10 if detail == 0 else 5, LIME)
    if hard is not None:
        r = (plinth or ((1.5, 0),))[0][0] * k
        w.box(hard, 'collision', 0, 1.2 * k, 0, r * 2, 2.4 * k, r * 2)


def great_chorten(b, hard, s, u, v, detail):
    """The big stupa in the east court: broad stepped plinth, dome with gilt niches, eyes and a painted spire."""
    w = Spot(*[s.at(u, 0, v)[i] for i in (0, 2)], s.yaw, s.base)
    y = 0.0
    for half, arm, h in ((4.1, 2.6, 0.55), (3.6, 2.3, 0.55), (3.15, 2.0, 0.5)):
        w.box(b, 'render', 0, y + h / 2, 0, half * 2, h, arm * 2, WHITE, skip=('bottom',))
        w.box(b, 'render', 0, y + h / 2, 0, arm * 2, h, half * 2, WHITE, skip=('bottom',))
        w.box(b, 'render', 0, y + h / 2 - 0.01, 0, half * 1.7, h - 0.02, half * 1.7, WHITE, skip=('bottom',))
        if hard is not None:
            w.box(hard, 'collision', 0, y + h / 2, 0, half * 1.8, h, half * 1.8)
        y += h
    n = (32, 16, 8)[detail]
    turned(b, 'render', w.at(0, y, 0), [(3.0, 0), (3.02, 0.16), (2.86, 0.22), (2.88, 0.42), (2.7, 0.48), (2.72, 0.66), (2.58, 0.72), (2.62, 1.3), (2.5, 2.0), (2.18, 2.7), (1.6, 3.25), (0.95, 3.5), (0, 3.6)], n, WHITE)
    if hard is not None:
        w.box(hard, 'collision', 0, y + 1.6, 0, 4.6, 3.2, 4.6)
    for q in range(4):
        t = w.turned(q)
        if detail < 2:
            torana(b, t, y + 0.75, 2.62, 0.66, max(detail, 0))
        t.box(b, 'render', 0, y + 3.95, 0.74, 1.5, 1.1, 0.06, LIME)
        if detail < 2:
            gaze(b, t, y + 3.98, 0.79, 0.24, 1)
    y += 4.5
    w.box(b, 'gilt', 0, y + 0.1, 0, 2.0, 0.2, 2.0, YELLOW)
    for i in range(13 if detail == 0 else 4):
        m = 13 if detail == 0 else 4
        r = 0.88 - 0.5 * i / m
        w.box(b, 'gilt', 0, y + 0.2 + 3.1 * (i + 0.5) / m, 0, r * 2, 3.1 / m, r * 2, '#d3a02c' if i % 2 else '#c4942a', skip=('bottom',))
    turned(b, 'gilt', w.at(0, y + 3.3, 0), [(0.3, 0), (0.34, 0.12), (0.2, 0.22), (0.24, 0.4), (0.06, 0.5), (0.05, 1.0), (0.0, 1.05)], 8 if detail == 0 else 5, GILT)


def wheel(b, w, u, y, v, r, h, detail, colour='#8f6a34', sides=None):
    """A prayer wheel on its axle."""
    n = sides or (8 if detail == 0 else 5)
    turned(b, 'gilt', w.at(u, y, v), [(r * 0.3, 0), (r, h * 0.08), (r * 0.9, h * 0.2), (r * 0.9, h * 0.8), (r, h * 0.92), (r * 0.3, h)], n, colour)


def enclosure(b, hard, s, ring, ground, detail):
    """The white wall, its 147 niches of prayer wheels behind yellow cloth, and the small stupas along its top."""
    total = sum(math.dist(p, q) for p, q in zip(ring, ring[1:] + ring[:1]))
    every = total / 150
    for i, (a, c) in enumerate(zip(ring, ring[1:] + ring[:1])):
        length = math.dist(a, c)
        mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        nx, nz = -(c[1] - a[1]) / length, (c[0] - a[0]) / length
        mid = s.at(0, 0, 0)
        if (mx - mid[0]) * nx + (mz - mid[2]) * nz < 0:
            nx, nz = -nx, -nz
        w = Spot(mx, mz, math.atan2(nx, nz), min(ground(*a), ground(*c), ground(mx, mz)) - 0.12)
        gate = abs((mx - mid[0]) * s.u[0] + (mz - mid[2]) * s.u[1] - GATE) < 1.5 and (mx - mid[0]) * s.v[0] + (mz - mid[2]) * s.v[1] < -40
        if gate:
            north_gate(b, hard, w, length / 2, detail)
            continue
        half = length / 2 + 0.2
        w.box(b, 'render', 0, 1.05, 0, half * 2, 2.1, 0.8, WHITE, skip=('bottom', 'top'))
        w.box(b, 'stone', 0, 0.2, 0, half * 2 + 0.1, 0.4, 1.0, '#b9b2a6', skip=('bottom',))
        # the sloping coping
        w.box(b, 'render', 0, 2.14, 0, half * 2 + 0.1, 0.12, 1.08, LIME)
        for side in (0, 1):
            t = w.turned(side * 2)
            b.face('render', [t.at(-half, 2.2, 0.52), t.at(half, 2.2, 0.52), t.at(half, 2.56, 0.0), t.at(-half, 2.56, 0.0)], LIME)
        if hard is not None:
            w.box(hard, 'collision', 0, 1.25, 0, half * 2, 2.7, 0.8)
        if detail == 2:
            w.box(b, 'cloth', 0, 1.42, 0.42, length - 1, 0.3, 0.02, '#c79a1c', skip=('back',))
            continue
        n = max(1, round(length / every))
        gap = length / n
        for k in range(n):
            u = -length / 2 + (k + 0.5) * gap
            shrine = (mx - mid[0]) * s.v[0] + (mz - mid[2]) * s.v[1] > 40 and abs(s_across(s, w.at(u, 0, 0)) + 6.4) < 2.2
            if not shrine:
                w.box(b, 'dark', u, 1.18, 0.41, 1.5, 0.86, 0.03, '#17120f', skip=('back',))
                if detail == 0:
                    for y in (0.73, 1.63):
                        w.box(b, 'wood', u, y, 0.45, 1.66, 0.09, 0.12, '#4a2f20', skip=('back',))
                    for j in range(4):
                        wheel(b, w, u + (j - 1.5) * 0.36, 0.8, 0.44, 0.13, 0.62, 1, ('#8f6a34', '#a57b3a', '#7a5a30')[(j + k) % 3], 6)
                # the yellow valance with its red and blue hem
                w.box(b, 'cloth', u, 1.5, 0.52, 1.6, 0.26, 0.02, '#e0a81e' if (k + i) % 3 else '#d39a1a', skip=('back',))
                if detail == 0:
                    w.box(b, 'cloth', u, 1.645, 0.525, 1.6, 0.05, 0.02, '#a8262a', skip=('back',))
                    if k % 2 == 0:
                        w.box(b, 'dark', u + gap / 2, 1.2, 0.41, 0.16, 0.22, 0.02, '#2a211c', skip=('back',))
            if k % (1 if detail == 0 else 2) == 0:
                w.box(b, 'render', u, 2.52, 0, 0.42, 0.3, 0.42, LIME, skip=('bottom',))
                turned(b, 'render', w.at(u, 2.66, 0), [(0.24, 0), (0.26, 0.1), (0.13, 0.22), (0.17, 0.3), (0.06, 0.42), (0.0, 0.56)], 7 if detail == 0 else 4, LIME)
        if detail == 0:  # marigold strings slung between them
            for k in range(n):
                u0, u1 = -length / 2 + (k + 0.5) * gap, -length / 2 + (k + 1.5) * gap
                if k == n - 1:
                    continue
                pts = [w.at(u0 + (u1 - u0) * t / 5, 2.32 - 0.34 * math.sin(math.pi * t / 5), 0.62 + 0.0 * t) for t in range(6)]
                for p, q in zip(pts, pts[1:]):
                    beam(b, 'cloth', p, q, 0.06, '#dd6a18' if k % 5 else '#e8b01e', sides=(0, 1, 2))


def s_across(s, p):
    return (p[0] - s.x) * s.u[0] + (p[2] - s.z) * s.u[1]


def notice(b, w, u, y, v, wide, high, colour, detail):
    w.box(b, 'metal', u, y, v, wide + 0.08, high + 0.08, 0.05, '#4c4a45')
    w.box(b, 'paint', u, y, v + 0.03, wide, high, 0.02, colour, skip=('back',))
    if detail == 0:
        for j in range(5):
            w.box(b, 'paint', u, y + high * (0.36 - j * 0.17), v + 0.045, wide * (0.82 if j else 0.6), high * 0.05, 0.01, '#2c2a24', skip=('back',))


def north_gate(b, hard, w, half, detail):
    """The entrance: the big prayer wheel's house under its gilt roof in the middle, an archway either side."""
    way, reach = 1.0, 3.95  # half width of an arch, and how far its middle is from the wheel house's
    for side in (-1, 1):
        m = side * reach
        for u, wide in ((m - way - 0.33, 0.66), (m + way + 0.33, 0.66)):
            w.box(b, 'render', u, 1.6, 0, wide, 3.2, 1.0, WHITE, skip=('bottom',))
            w.box(b, 'render', u, 2.45, 0, wide + 0.12, 0.12, 1.12, LIME)
            if hard is not None:
                w.box(hard, 'collision', u, 1.6, 0, wide - 0.1, 3.2, 1.0)
        n = 8 if detail == 0 else 4
        for face in (0, 1):  # the arch over the way, and the wall on it
            t = w.turned(face * 2)
            x = m if face == 0 else -m
            pts = [(x + way * math.cos(i * math.pi / n), 2.25 + 0.75 * math.sin(i * math.pi / n)) for i in range(n + 1)]
            for (u0, y0), (u1, y1) in zip(pts, pts[1:]):
                b.face('render', [t.at(u1, y1, 0.5), t.at(u0, y0, 0.5), t.at(u0, 3.5, 0.5), t.at(u1, 3.5, 0.5)], WHITE)
            if detail < 2:
                t.box(b, 'cloth', x, 2.75, 0.52, way * 2, 0.34, 0.02, '#e0a81e' if face == 0 else '#a8262a')
        for i in range(n):
            a0, a1 = i * math.pi / n, (i + 1) * math.pi / n
            b.face('render', [w.at(m + way * math.cos(a0), 2.25 + 0.75 * math.sin(a0), 0.5), w.at(m + way * math.cos(a1), 2.25 + 0.75 * math.sin(a1), 0.5), w.at(m + way * math.cos(a1), 2.25 + 0.75 * math.sin(a1), -0.5), w.at(m + way * math.cos(a0), 2.25 + 0.75 * math.sin(a0), -0.5)], TRIM)
        w.box(b, 'render', m, 3.58, 0, way * 2 + 1.7, 0.2, 1.3, LIME)
        w.box(b, 'render', m, 3.78, 0, way * 2 + 1.0, 0.24, 0.9, WHITE, skip=('bottom',))
        if detail < 2:
            for u in (-1.0, 0, 1.0):
                turned(b, 'render', w.at(m + u, 3.88, 0), [(0.3, 0), (0.32, 0.14), (0.15, 0.3), (0.2, 0.42), (0.06, 0.58), (0.0, 0.8)], 8 if detail == 0 else 5, LIME)
            notice(b, w, m + side * (way + 0.98), 1.75, 0.55, 0.62, 1.15, '#d9c22a', detail)
    # the ends of the wall up to the arches
    for side in (-1, 1):
        a = reach + way + 0.6
        if half > a:
            w.box(b, 'render', side * (a + half + 0.2) / 2, 1.3, 0, half + 0.2 - a, 2.6, 0.9, WHITE, skip=('bottom',))
            if hard is not None:
                w.box(hard, 'collision', side * (a + half + 0.2) / 2, 1.3, 0, half + 0.2 - a, 2.6, 0.9)
    # The wheel house: brick piers and dark screens, a deep yellow frill, a steep gilt roof.
    q = Spot(*[w.at(0, 0, -2.0)[i] for i in (0, 2)], w.yaw, w.base)
    r = 2.35
    q.box(b, 'stone', 0, 0.2, 0, r * 2 + 0.3, 0.4, r * 2 + 0.3, '#b3a99c', skip=('bottom',))
    if hard is not None:
        q.box(hard, 'collision', 0, 1.6, 0, r * 2, 3.2, r * 2)
    for k in range(4):
        t = q.turned(k)
        for u in (-r + 0.22, r - 0.22):
            t.box(b, 'brick', u, 1.65, r - 0.22, 0.44, 2.9, 0.44, '#ffffff', skip=('bottom',))
        t.box(b, 'wood', 0, 3.0, r - 0.12, r * 2, 0.4, 0.3, '#5c2a22')
        if k == 2:
            t.box(b, 'boudhaart', 0, 1.6, r - 0.3, r * 2 - 0.8, 2.6, 0.04, '#ffffff', skip=('back', 'left', 'right', 'top', 'bottom'))
            place_art(b, 'mural', 1)
        elif detail < 2:
            t.box(b, 'wood', 0, 0.75, r - 0.16, r * 2 - 0.8, 0.7, 0.1, '#6a3022')
            for i in range(7 if detail == 0 else 3):
                u = -r + 0.7 + (r * 2 - 1.4) * i / (6 if detail == 0 else 2)
                t.box(b, 'metal', u, 1.95, r - 0.16, 0.04, 1.7, 0.04, '#2a2622')
        # the frill, and the roof's four slopes with their ribs
        e, y0, y1, g = r + 0.95, 3.35, 6.1, 0.55
        if detail < 2:
            n = 26 if detail == 0 else 4
            for i in range(n):
                a0, a1 = -e + 2 * e * i / n, -e + 2 * e * (i + 1) / n
                drop = 0.34 if i % 2 else 0.4
                b.face('cloth', [t.at(a0, y0 - drop, e - 0.02), t.at(a1, y0 - drop, e - 0.02), t.at(a1, y0, e - 0.02), t.at(a0, y0, e - 0.02)], '#e3ab1f' if i % 2 else '#cf951a')
        n = 9 if detail == 0 else 1
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            k2 = 0.8 + 0.3 * chance(k, i, 5)
            b.face('gilt', [t.at(-e + 2 * e * t0, y0, e), t.at(-e + 2 * e * t1, y0, e), t.at(-g + 2 * g * t1, y1, g), t.at(-g + 2 * g * t0, y1, g)], '#b98f3a', shade=[k2] * 4)
            if detail == 0:
                beam(b, 'gilt', t.at(-e + 2 * e * t0, y0 + 0.05, e), t.at(-g + 2 * g * t0, y1 + 0.05, g), 0.09, '#d6ab48', sides=(1, 2, 3))
        t.box(b, 'gilt', 0, y0 - 0.03, e - 0.05, e * 2, 0.1, 0.14, '#c79a3a')
        t.box(b, 'gilt', 0, y1 + 0.2, g, g * 2 + 0.1, 0.45, 0.06, '#c79a3a', skip=('back',))
    b.face('wood', [q.at(x * (r + 0.9), 3.33, z * (r + 0.9)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], '#4a2a1e')
    wheel(b, q, 0, 0.55, 0, 1.15, 2.3, detail, '#a3282a', 20 if detail == 0 else 8)
    turned(b, 'gilt', q.at(0, 6.3, 0), [(0.62, 0), (0.7, 0.1), (0.6, 0.25), (0.72, 0.35), (0.4, 0.5), (0.18, 0.6), (0.34, 0.8), (0.4, 0.95), (0.2, 1.12)], 12 if detail == 0 else 6, '#c0923a')
    if detail < 2:  # the double thunderbolt on top
        for k in range(4):
            t = q.turned(k)
            for (u0, y0), (u1, y1) in (((0.1, 0), (0.42, 0.14)), ((0.42, 0.14), (0.52, 0.32)), ((0.52, 0.32), (0.4, 0.5))):
                beam(b, 'gilt', t.at(u0, 7.55 + y0, 0), t.at(u1, 7.55 + y1, 0), 0.13, '#c0923a')
        turned(b, 'gilt', q.at(0, 7.4, 0), [(0.18, 0), (0.24, 0.25), (0.12, 0.45), (0.2, 0.7), (0.24, 0.85), (0.02, 1.25)], 8, '#c0923a')


# The painted sheet src/world/valley/boudhaart.ts: name, column and row of the lower left corner, width and
# height, in sixty-fourths of the sheet, from the bottom.
ART = {
    'sign': (0, 40, 8, 4), 'thangka': (0, 28, 4, 12), 'roundel': (0, 20, 4, 8), 'cornice': (0, 16, 32, 4), 'wheels': (0, 12, 32, 4), 'mantra': (0, 8, 32, 4),
    'clouds': (0, 0, 32, 8), 'shop': (32, 32, 8, 16), 'window': (32, 16, 4, 16), 'mural': (32, 0, 32, 16),
}


def art(kind, k=0):
    """The corners of one picture on the sheet, anticlockwise from the lower left."""
    u, v, w, h = ART[kind]
    if kind == 'mural' and k:  # its left or its right half
        u, w = u + (k - 1) * w // 2, w // 2
    if kind in ('sign', 'shop', 'window'):
        across = {'sign': 4, 'shop': 4, 'window': 8}[kind]
        rows = {'sign': 6, 'shop': 2, 'window': 1}[kind]
        k %= across * rows
        u, v = u + (k % across) * w, v + (k // across) * h
    elif kind in ('thangka', 'roundel'):
        u += (k % 8) * w
    e = 0.12
    return [((u + e) / 64, (v + e) / 64), ((u + w - e) / 64, (v + e) / 64), ((u + w - e) / 64, (v + h - e) / 64), ((u + e) / 64, (v + h - e) / 64)]


def place_art(b, kind, k=0):
    """Gives the last four-cornered face drawn its picture."""
    p = b.parts['boudhaart']
    p['uv'][-4:] = art(kind, k)


def picture(b, w, u0, u1, y0, y1, v, kind, k=0, colour='#ffffff', shade=None):
    b.face('boudhaart', [w.at(u0, y0, v), w.at(u1, y0, v), w.at(u1, y1, v), w.at(u0, y1, v)], colour, uv=art(kind, k), shade=shade)


def ajima(b, hard, s, detail):
    """The shrine of Ajima (Hariti) beside the entrance: white below, red above, a red roof with a little lantern."""
    w = Spot(*[s.at(9.6, 0, -43.7)[i] for i in (0, 2)], s.yaw - 0.16, s.base)
    hw, hd = 3.5, 2.55
    w.box(b, 'render', 0, 1.7, 0, hw * 2, 3.8, hd * 2, WHITE, skip=('bottom', 'top'))
    w.box(b, 'stone', 0, 0.15, 0, hw * 2 + 0.4, 0.5, hd * 2 + 0.4, '#b9b2a6', skip=('bottom',))
    w.box(b, 'render', 0, 3.7, 0, hw * 2 + 0.24, 0.16, hd * 2 + 0.24, LIME)
    w.box(b, 'render', 0, 4.5, 0, hw * 2 + 0.06, 1.5, hd * 2 + 0.06, '#a5372b', skip=('bottom', 'top'))
    if hard is not None:
        w.box(hard, 'collision', 0, 2.4, 0, hw * 2, 5.4, hd * 2)
    for k in range(4):
        t = w.turned(k)
        half, out = (hw, hd) if k % 2 == 0 else (hd, hw)
        if detail < 2:  # the row of painted brackets where white meets red
            n = int(half * 2 / 0.42) if detail == 0 else 5
            for i in range(n):
                t.box(b, 'paint', -half + (i + 0.5) * half * 2 / n, 3.58, out + 0.1, 0.2, 0.2, 0.16, '#a5372b', skip=('back',))
        if k in (1, 2):
            t.box(b, 'wood', 0, 1.9, out + 0.05, 1.25, 1.5, 0.12, '#7a2a22', skip=('back',))
            t.box(b, 'dark', 0, 1.9, out + 0.12, 0.95, 1.2, 0.02, '#1d1512', skip=('back',))
            t.box(b, 'wood', 0, 2.85, out + 0.35, 1.7, 0.1, 0.75, '#8a3a2a')
        if k == 0:  # the door, on the court side
            t.box(b, 'wood', 0, 1.35, out + 0.06, 1.7, 2.5, 0.14, '#7a2a22', skip=('back', 'bottom'))
            t.box(b, 'dark', 0, 1.25, out + 0.14, 1.2, 2.1, 0.02, '#1d1512', skip=('back',))
            t.box(b, 'gilt', 0, 2.75, out + 0.12, 1.5, 0.4, 0.1, GILT)
        t.box(b, 'dark', 0, 4.5, out + 0.05, 0.9, 0.55, 0.03, '#1d1512', skip=('back',))
        e = 0.55
        b.face('tiles', [t.at(-half - e, 5.2, out + e), t.at(half + e, 5.2, out + e), t.at(max(0.5, half - 2.0), 6.6, max(0.5, out - 2.0) if k % 2 == 0 else out - 2.0), t.at(-max(0.5, half - 2.0), 6.6, max(0.5, out - 2.0) if k % 2 == 0 else out - 2.0)], '#c4604a')
        t.box(b, 'wood', 0, 5.16, out + e, half * 2 + e * 2, 0.12, 0.1, '#6a2a20')
    w.box(b, 'tiles', 0, 6.6, 0, 3.2, 0.1, 1.3, '#b9543f')
    w.box(b, 'render', 0, 6.95, 0, 0.9, 0.75, 0.9, '#a5372b', skip=('bottom',))
    w.box(b, 'gilt', 0, 7.35, 0, 1.2, 0.1, 1.2, DARK_GILT)
    turned(b, 'gilt', w.at(0, 7.4, 0), [(0.42, 0), (0.45, 0.14), (0.2, 0.35), (0.26, 0.5), (0.08, 0.7), (0.0, 1.1)], 8 if detail == 0 else 5, GILT)


def lamp_house(b, hard, s, u, v, detail):
    """The open yellow pavilion where butter lamps burn."""
    w = Spot(*[s.at(u, 0, v)[i] for i in (0, 2)], s.yaw - 0.3, s.base)
    r = 1.7
    w.box(b, 'stone', 0, 0.12, 0, r * 2 + 0.2, 0.3, r * 2 + 0.2, '#a99f92', skip=('bottom',))
    for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        w.box(b, 'paint', a * (r - 0.1), 1.45, c * (r - 0.1), 0.16, 2.5, 0.16, '#d39a22')
    w.box(b, 'paint', 0, 0.85, 0, r * 1.5, 0.08, r * 1.2, '#8f7a44')
    w.box(b, 'metal', 0, 0.5, 0, r * 1.4, 0.7, r * 1.1, '#5b5042', skip=('bottom', 'top'))
    if detail == 0:
        for i in range(7):
            for j in range(5):
                p = w.at(-1.1 + i * 0.366, 0.89, -0.8 + j * 0.4)
                turned(b, 'gilt', p, [(0.05, 0), (0.03, 0.05), (0.07, 0.12)], 5, '#c9a24a')
                b.box('lamp', (p[0], p[1] + 0.17, p[2]), (0.035, 0.08, 0.035), '#ffd27a', skip=('bottom',))
    for k in range(4):
        t = w.turned(k)
        e = r + 0.45
        b.face('paint', [t.at(-e, 2.65, e), t.at(e, 2.65, e), t.at(0.4, 3.75, 0.4), t.at(-0.4, 3.75, 0.4)], '#d3a62e' if k % 2 else '#c89a28')
        t.box(b, 'cloth', 0, 2.55, e, e * 2, 0.24, 0.02, '#e0b63a')
    b.face('paint', [w.at(x * (r + 0.4), 2.64, z * (r + 0.4)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], '#8a6a2a')
    w.box(b, 'paint', 0, 3.85, 0, 0.7, 0.25, 0.7, '#c89a28')
    turned(b, 'gilt', w.at(0, 3.95, 0), [(0.2, 0), (0.22, 0.12), (0.08, 0.25), (0.0, 0.6)], 6, GILT)
    if hard is not None:
        w.box(hard, 'collision', 0, 0.9, 0, r * 2, 1.8, r * 2)


def south_shrine(b, hard, s, ring, ground, detail):
    """The carved white shrine front in the south wall, which the lane from the road looks on to."""
    # the wall it stands in: the one straight south
    best = None
    for a, c in zip(ring, ring[1:] + ring[:1]):
        for t in range(1, 20):
            p = (a[0] + (c[0] - a[0]) * t / 20, a[1] + (c[1] - a[1]) * t / 20)
            d = abs(s_across(s, (p[0], 0, p[1])) + 6.4)
            if (p[1] - s.z) > 30 and (best is None or d < best[0]):
                best = (d, p, math.atan2(-(c[1] - a[1]) * (1 if c[0] < a[0] else -1), abs(c[0] - a[0])))
    p = best[1]
    yaw = best[2]
    w = Spot(p[0], p[1], yaw, ground(*p) - 0.1)
    if (p[0] - s.x) * math.sin(yaw) + (p[1] - s.z) * math.cos(yaw) < 0:
        w = w.turned(2)
    body, trim = '#dccfc2', '#e8ddd0'
    w.box(b, 'render', 0, 1.7, 0.3, 3.4, 3.4, 1.4, body, skip=('bottom',))
    w.box(b, 'stone', 0, 0.25, 0.45, 3.7, 0.5, 1.6, '#c8bdb0', skip=('bottom',))
    w.box(b, 'dark', 0, 1.65, 1.01, 1.1, 2.1, 0.04, '#191413', skip=('back',))
    for side in (-1, 1):
        turned(b, 'render', w.at(side * 0.95, 0.5, 1.15), [(0.24, 0), (0.24, 0.12), (0.17, 0.18), (0.19, 1.0), (0.17, 1.9), (0.25, 2.0), (0.25, 2.15)], 10 if detail == 0 else 6, trim)
        w.box(b, 'render', side * 1.45, 1.85, 1.02, 0.5, 2.7, 0.1, trim, skip=('back',))
        wheel(b, w, side * 2.15, 1.05, 0.75, 0.2, 0.75, detail, '#7d5c32')
    for y, wide, high, deep in ((2.75, 3.5, 0.16, 1.7), (3.45, 3.9, 0.18, 2.0), (3.62, 3.5, 0.14, 1.7)):
        w.box(b, 'render', 0, y, 0.3, wide, high, deep, trim)
    n = 10 if detail == 0 else 5
    b.face('render', [w.at(0.72 * math.cos(i * math.pi / n), 2.72 + 0.62 * math.sin(i * math.pi / n), 1.2) for i in range(n + 1)], '#cdbfb0')
    if detail == 0:
        for i in range(9):
            a = (i + 0.5) * math.pi / 9
            b.blob('render', w.at(0.52 * math.cos(a), 2.78 + 0.42 * math.sin(a), 1.2), 0.1, trim, seed=i)
        b.blob('render', w.at(0, 2.95, 1.22), 0.2, trim, seed=4)
        for side in (-1, 1):  # scrolls beside the top stupa
            pts = [w.at(side * (0.45 + 0.12 * i), 3.75 + 0.42 * math.exp(-i * 0.35) + 0.08 * math.sin(i * 1.7), 0.5) for i in range(9)]
            for a, c in zip(pts, pts[1:]):
                beam(b, 'render', a, c, 0.14, trim)
    for u, k in ((0, 1.0), (-1.5, 0.6), (1.5, 0.6)):
        turned(b, 'render', w.at(u, 3.68, 0.35), [(0.42 * k, 0), (0.46 * k, 0.3 * k), (0.3 * k, 0.52 * k), (0.16 * k, 0.6 * k), (0.2 * k, 0.72 * k), (0.05 * k, 0.95 * k), (0.0, 1.15 * k)], 10 if detail == 0 else 5, LIME)
    if hard is not None:
        w.box(hard, 'collision', 0, 1.7, 0.4, 3.4, 3.4, 1.4)
    # The black stone chaitya hung with scarves, and the white lamp post beside it.
    for (u, v), dark in (((1.5, 2.5), True), ((-1.4, 2.4), False)):
        t = Spot(*[w.at(u, 0, v)[i] for i in (0, 2)], w.yaw, w.base)
        if dark:
            y = 0.0
            for r, h in ((0.95, 0.2), (0.78, 0.18), (0.62, 0.18), (0.48, 0.2), (0.36, 0.28)):
                t.box(b, 'stone', 0, y + h / 2, 0, r * 2, h, r * 2, '#4b4743', skip=('bottom',))
                y += h
            turned(b, 'stone', t.at(0, y, 0), [(0.3, 0), (0.32, 0.25), (0.2, 0.42), (0.14, 0.5), (0.16, 0.62), (0.03, 0.95)], 8, '#4b4743')
            t.box(b, 'cloth', 0, y + 0.2, 0.32, 0.3, 0.5, 0.02, '#e9e4d6')
            if detail == 0:
                for i in range(14):
                    q = t.at(0.86 * math.cos(i * math.tau / 14), 0.2, 0.86 * math.sin(i * math.tau / 14))
                    b.box('lamp', (q[0], q[1] + 0.06, q[2]), (0.06, 0.1, 0.06), '#ffcf7a', skip=('bottom',))
        else:
            turned(b, 'render', t.at(0, 0, 0), [(0.62, 0), (0.62, 0.15), (0.52, 0.2), (0.48, 1.0), (0.6, 1.1), (0.6, 1.25), (0.3, 1.4), (0.34, 1.55), (0.1, 1.75), (0.0, 2.0)], 10 if detail == 0 else 6, LIME_OLD)
        if hard is not None:
            t.box(hard, 'collision', 0, 0.7, 0, 1.2, 1.4, 1.2)


def bed(b, hard, s, lists, u0, u1, v0, v1, detail, seed):
    """A planted bed with a low brick kerb."""
    m, n = (u0 + u1) / 2, (v0 + v1) / 2
    w, d = abs(u1 - u0), abs(v1 - v0)
    s.box(b, 'brick', m, 0.2, n, w, 0.7, d, '#ffffff', skip=('bottom', 'top'))
    s.box(b, 'concrete', m, 0.42, n, w - 0.2, 0.2, d - 0.2, SOIL, skip=('bottom', 'left', 'right', 'front', 'back'))
    if detail < 2:
        for a, c, p, q in ((m, n - d / 2 + 0.1, w, 0.2), (m, n + d / 2 - 0.1, w, 0.2), (m - w / 2 + 0.1, n, 0.2, d), (m + w / 2 - 0.1, n, 0.2, d)):
            s.box(b, 'brick', a, 0.55, c, p, 0.08, q, '#f0c0a8')
    if hard is not None:
        s.box(hard, 'collision', m, 0.3, n, w, 0.8, d)
    for i in range(max(3, int(w * d / (3.2, 4.5, 8)[detail]))):  # clipped bushes
        u, v = u0 + (u1 - u0) * (0.12 + 0.76 * chance(seed, i, 11)), v0 + (v1 - v0) * (0.12 + 0.76 * chance(i, seed, 12))
        r = 0.6 + 0.55 * chance(i, seed, 13)
        b.blob('foliage', s.at(u, 0.45 + r * 0.6, v), r, ('#48702c', '#5d8a35', '#3a5f28', '#7d9a3a')[int(chance(seed, i, 14) * 4)], seed=i)
    if detail == 0:
        for i in range(max(2, int(w * d / 3.4))):
            u, v = u0 + (u1 - u0) * (0.15 + 0.7 * chance(seed, i)), v0 + (v1 - v0) * (0.15 + 0.7 * chance(i, seed, 2))
            x, _, z = s.at(u, 0, v)
            lists['shrubs'].append([round(x, 1), round(z, 1), round(0.75 + 0.5 * chance(i, 5, seed), 2)])
        for i in range(int(w * d * 0.9)):  # marigolds and roses
            u, v = u0 + (u1 - u0) * (0.08 + 0.84 * chance(seed, i, 3)), v0 + (v1 - v0) * (0.08 + 0.84 * chance(i, seed, 6))
            b.blob('foliage', s.at(u, 0.68, v), 0.17, ('#e07a1c', '#d8b22a', '#b8303a', '#3f6b2a', '#4d7a33')[int(chance(i, 9, seed) * 5)], seed=i)


def banner(b, hard, s, u, v, base, high, detail, seed=0):
    """A tall pole with a long upright flag and a gilt drum on its head."""
    p = s.at(u, base, v)
    b.tube('wood', p, 0.09, 0.07, high, 6 if detail == 0 else 4, '#7a5a40')
    turned(b, 'gilt', (p[0], p[1] + high, p[2]), [(0.1, 0), (0.24, 0.05), (0.26, 0.55), (0.3, 0.6), (0.12, 0.72), (0.03, 1.1)], 8 if detail == 0 else 4, DARK_GILT)
    parts = (BLUE, '#eceae4', RED, GREEN, '#e8c222')
    low, tall = high * 0.16, high * 0.78
    for i, colour in enumerate(parts):
        h1, h0 = low + tall * (5 - i) / 5, low + tall * (4 - i) / 5
        q = [s.at(u + 0.08, base + h0, v), s.at(u + 0.62 + 0.1 * math.sin(i + seed), base + h0, v + 0.12 * math.cos(i * 1.3 + seed)), s.at(u + 0.62 + 0.1 * math.sin(i + 1 + seed), base + h1, v + 0.12 * math.cos(i * 1.3 + 1.3 + seed)), s.at(u + 0.08, base + h1, v)]
        b.face('cloth', q, colour)
    if hard is not None:
        b_ = s.at(u, base + 1.2, v)
        hard.box('collision', b_, (0.2, 2.4, 0.2))


def rider(b, s, u, v, base, detail):
    """One of the two white figures on elephants at the foot of the northern stairs."""
    from bhaktapur import ball, elephant
    w = Spot(*[s.at(u, 0, v)[i] for i in (0, 2)], s.yaw + math.pi, s.base + base)
    w.box(b, 'render', 0, 0.6, 0, 1.5, 1.2, 2.1, WHITE, skip=('bottom',))
    w.box(b, 'render', 0, 1.22, 0, 1.7, 0.14, 2.3, LIME)
    elephant(b, w, 0, 1.28, -0.1, 0.95, detail, '#eae6dc', 'render')
    if detail < 2:
        ball(b, 'render', w.at(0, 3.0, -0.2), (0.24, 0.36, 0.2), '#e9dfca', w.yaw, 1)
        ball(b, 'render', w.at(0, 3.5, -0.18), (0.14, 0.17, 0.15), '#e2c8a4', w.yaw, 1)
        turned(b, 'gilt', w.at(0, 3.62, -0.18), [(0.16, 0), (0.12, 0.14), (0.0, 0.34)], 6, GILT)
        beam(b, 'render', w.at(0.2, 3.15, -0.15), w.at(0.5, 3.7, 0.05), 0.1, '#e2c8a4')
        beam(b, 'gilt', w.at(0.5, 3.55, 0.05), w.at(0.56, 4.35, 0.08), 0.05, GILT)


def yard(b, s, ring, ground, detail):
    """Grey flagstones inside the wall, from it to under the lowest terrace."""
    step = (3.0, 6.0, 12.0)[detail]
    cx, cz = s.x, s.z
    for p, q in zip(ring, ring[1:] + ring[:1]):
        n = max(1, round(math.dist(p, q) / step))
        for i in range(n):
            a, c = [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for t in (i / n, (i + 1) / n)]
            marks = (0.62, 0.8, 1.0) if detail < 2 else (0.62, 1.0)
            for t0, t1 in zip(marks, marks[1:]):
                quad_ = [(cx + (o[0] - cx) * t, cz + (o[1] - cz) * t) for o, t in ((a, t0), (c, t0), (c, t1), (a, t1))]
                up = [(x, ground(x, z) + 0.05, z) for x, z in quad_]
                if (up[1][0] - up[0][0]) * (up[2][2] - up[0][2]) - (up[1][2] - up[0][2]) * (up[2][0] - up[0][0]) > 0:
                    up = up[::-1]
                k = 0.8 + 0.2 * chance(i, p[0], t0)
                b.face('slabs', up, '#cfc9bf', uv=[(o[0] / 1.6, -o[2] / 1.6) for o in up], shade=[k] * 4)


def mats(b, s, detail):
    """Boards where pilgrims throw themselves down, under blue and grey sheets, in the east court."""
    if detail == 2:
        return
    for i in range(16):
        u, v = 43.4 + 1.15 * (i % 8), 14.6 + 2.5 * (i // 8)
        if i % 8 > 6 - (i // 8) * 2:
            continue
        s.box(b, 'wood', u, 0.17, v, 0.72, 0.12, 1.95, '#8a6a4c', skip=('bottom',))
        if i % 3:
            s.box(b, 'cloth', u, 0.245, v, 0.78, 0.03, 1.7, ('#2d62a8', '#9aa0a2', '#3a74b8')[i % 3], skip=('bottom',))
    for i in range(5):
        u = 43.2 + i * 1.3
        s.box(b, 'wood', u, 0.17, -13.2, 0.72, 0.12, 1.95, '#8a6a4c', skip=('bottom',))
        s.box(b, 'cloth', u, 0.245, -13.2, 0.78, 0.03, 1.7, '#2d62a8' if i % 2 else '#8f9698', skip=('bottom',))


def wall_ring(data, s):
    """The mapped wall, with the bay of the north gate a little further in and wide enough for it."""
    out = []
    for x, z in data['shapes']['wall']:
        u, v = (x - s.x) * s.u[0] + (z - s.z) * s.u[1], (x - s.x) * s.v[0] + (z - s.z) * s.v[1]
        if v < -48:
            u, v = (GATE - 5.75 if u < 0 else GATE + 5.75), -48.0
        p = s.at(u, 0, v)
        out.append((p[0], p[2]))
    return out


def boudha(detail, ground, solid, data, lists):
    b = Build()
    hard = solid if detail == 0 else None
    data = outlines()
    s = place(data, ground)
    ring = wall_ring(data, s)
    yard(b, s, ring, ground, detail)
    enclosure(b, hard, s, ring, ground, detail)
    for t, low, high, upper, colour, reach in ((ONE, -0.6, H1, TWO, FLOOR[0], 5.0), (TWO, H1, H2, THREE, FLOOR[1], 5.0), (THREE, H2, H3, None, FLOOR[2], 7.0)):
        scarp(b, hard, s, t, low, high, detail)
        floors(b, s, high, t, upper, colour, reach, detail)
        if hard is not None:
            decks(hard, s, high, t)
    runs(b, s, H1, ONE, wall_feet(TWO), FLOOR[0], 5.6, 1, detail)
    runs(b, s, H2, TWO, wall_feet(THREE), FLOOR[1], 6.0, 2, detail)
    circle = [(DRUM * math.sin(k * math.tau / 48), DRUM * math.cos(k * math.tau / 48)) for k in range(48)]
    around = [(p, q, p, q) for p, q in zip(circle, circle[1:] + circle[:1])]
    runs(b, s, H3, THREE, around, FLOOR[2], 8.0, 3, detail)
    drum(b, hard, s, detail)
    dome_of(b, s, detail)
    tie = crown_of(b, s, detail)
    strings(b, s, tie, detail)
    # The stairs: up the middle of each side from terrace to terrace, and a short one on to the drum.
    for k in range(4):
        w = s.turned(k)
        e1, e2, e3 = [t[0][1] if k % 2 == 0 else t[2][0] for t in (ONE, TWO, THREE)]
        steps(b, hard, w, 2.2, e2 + 2.5, e2, H1, H2, detail, posts=True)
        steps(b, hard, w, 2.0, e3 + 2.5, e3, H2, H3, detail, posts=True)
        steps(b, hard, w, 1.3, DRUM + 1.7, DRUM - 0.2, H3, 9.62, detail)
        if detail < 2:
            torana(b, w, 9.66, 17.75, 0.95, detail)
        if k == 1:  # down into the east court
            steps(b, hard, w, 2.0, e1 + 4.6, e1, 0.0, H1, detail, posts=True)
        if k == 2:  # from both archways of the gate
            for side in (-1, 1):
                q = Spot(*[w.at(-GATE + side * 3.95, 0, 0)[i] for i in (0, 2)], w.yaw, w.base)
                steps(b, hard, q, 1.15, 46.4, e1, 0.0, H1, detail)
            if hard is not None:  # nothing to fall between the flights
                pass
    # Four white stupas on the lowest terrace's corners, four more beside the northern and eastern stairs.
    for u, v, k in ((-36.4, 16.4, 1.15), (36.4, 16.4, 1.15), (36.4, -16.4, 1.15), (-36.4, -16.4, 1.15), (-17.4, -34.6, 1.0), (17.4, -34.6, 1.0), (-17.4, 35.2, 1.0), (17.4, 35.2, 1.0)):
        chorten(b, hard, s, u, v, H1, k, detail, 'white')
    for side in (-1, 1):
        rider(b, s, side * 3.9, -34.6, H1, detail)
        if hard is not None:
            s.box(hard, 'collision', side * 3.9, H1 + 1.4, -34.6, 1.5, 2.8, 2.1)
    # The bronze shrine between them, and the shelf of offerings.
    if detail < 2:
        turned(b, 'metal', s.at(0, H1, -36.2), [(0.8, 0), (0.85, 0.2), (0.55, 0.35), (0.62, 0.9), (0.5, 1.4), (0.7, 1.5), (0.3, 1.9), (0.34, 2.1), (0.05, 2.7)], 10 if detail == 0 else 6, '#7b6136')
    # The east court.
    great_chorten(b, hard, s, 49.4, -6.6, detail)
    chorten(b, hard, s, 49.8, 7.6, 0.0, 1.5, detail, 'gilt')
    chorten(b, hard, s, 48.0, 12.0, 0.0, 0.9, detail, 'gilt')
    chorten(b, hard, s, 50.6, 2.5, 0.0, 0.85, detail, 'gilt')
    chorten(b, hard, s, 47.4, 3.6, 0.0, 0.5, detail, 'white')
    mats(b, s, detail)
    ajima(b, hard, s, detail)
    lamp_house(b, hard, s, 17.4, -41.9, detail)
    south_shrine(b, hard, s, ring, ground, detail)
    beds = [(21.8, 30.5, 33.8, 37.4), (33.8, 38.4, 21.2, 27.4)]
    for i, (a, c) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
        for j, (u0, u1, v0, v1) in enumerate(beds):
            if a < 0 and j == 1:
                u0, u1 = 33.6, 36.6
            if a < 0 and j == 0:
                u1 = 27.4
            bed(b, hard, s, lists, a * u0, a * u1, c * v0, c * v1, detail, i * 2 + j)
    for i, (u, v, high) in enumerate(((-8.8, -44.4, 9.5), (-11.6, -43.4, 8.0), (45.0, -17.0, 9.0), (47.4, 16.8, 9.0), (53.2, 1.0, 8.0), (-24.0, 39.0, 8.0), (24.0, 38.4, 8.0))):
        banner(b, hard, s, u, v, 0.0, high, detail, i)
    if detail == 0:
        for u, v, r, n in ((4.0, -34.0, 5, 20), (33.0, -47.0, 5, 45)):
            x, _, z = s.at(u, 0, v)
            lists['flocks'].append([round(x, 1), round(z, 1), r, n] )
    return b
