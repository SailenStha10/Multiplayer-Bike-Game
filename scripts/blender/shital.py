# Shital Niwas, the President's house in Maharajgunj.
#
# The map leaves the palace out: its courtyard plan is read off the Google Open Buildings 2.5D survey
# (2023, CC BY 4.0), to about 2 m, and so is the 13 m of its roof. The front follows two photos the
# user gave (one straight on, one from the air): every part is placed by its share of the front's width
# and height. ESTIMATED: depths, how far things stand out, the round garden's size, the drives.
# NOT SEEN in any photo: the back, the sides but the ends of the front, the courtyard.
import json, math
from common import DATA, Build, clearance, inside
from facade import GLASS, Site, Wall, boundary, clipped, column, flag, flowers, norfolk, pane, tree
from parks import lathe

CIVIC = json.load(open(f'{DATA}/civic.json'))
# The front's middle, and the angle the ring wall also has.
SHITAL, SHITAL_TURN = (-3747.6, -4736.0), math.atan2(0.225, 0.974)
FLOWERS = ('#d23a2c', '#e8762a', '#f0b52e', '#f1ead8', '#c8447a')
RED, OCHRE, DEEP, WHITE, PALE, PINK, BLUE = '#7e2f2b', '#e0ab45', '#a9722f', '#f3f1ea', '#cdd3e4', '#cf9c86', '#1f6fb0'


def arches(w, u0, u1, y, high, out, detail, wide=0.78):
    """The band of little pointed arches under the eaves: ochre, with the hollows darker."""
    w.slab('render', u0, u1, y, y + high, out, OCHRE)
    if detail:
        return
    n = max(1, round((u1 - u0) / wide))
    step = (u1 - u0) / n
    for k in range(n):
        m, r = u0 + (k + 0.5) * step, step * 0.4
        f = [(m - r, y + 0.1), (m + r, y + 0.1), (m + r, y + high * 0.45), (m + r * 0.6, y + high * 0.72), (m, y + high * 0.92), (m - r * 0.6, y + high * 0.72), (m - r, y + high * 0.45)]
        w.b.face('render', [w.at(u, h, out + 0.015) for u, h in f], DEEP)


def shuttered(w, u, y, wide, high, detail, leaves=2, door=False):
    """A white casement with its louvred shutters folded back on both sides."""
    if detail == 2:
        w.quad('paint', u - wide / 2, u + wide / 2, y, y + high, 0.05, '#aeb2bd')
        return
    a, c = u - wide / 2, u + wide / 2
    w.quad('paint' if door else pane(w, u, y, 1), a, c, y, y + high, 0.05, PALE if door else GLASS)
    if detail:
        w.quad('paint', a, c, y + high * 0.72, y + high * 0.78, 0.07, WHITE)
        return
    for p in (a, c - 0.09):
        w.slab('paint', p, p + 0.09, y, y + high, 0.1, WHITE)
    for h in (y, y + high * 0.72, y + high - 0.09):
        w.slab('paint', a, c, h, h + 0.09, 0.1, WHITE)
    n = max(2, round(wide / 0.42))
    for k in range(1, n):
        x = a + (c - a) * k / n
        w.quad('paint', x - 0.025, x + 0.025, y, y + high, 0.085, WHITE)
    for h in (0.24, 0.48, 0.86):
        w.quad('paint', a, c, y + high * h, y + high * h + 0.04, 0.085, WHITE)
    if door:
        for h in range(9):
            w.quad('paint', a + 0.14, c - 0.14, y + 0.15 + h * high * 0.075, y + 0.19 + h * high * 0.075, 0.075, '#98a3bf')
        return
    # The shutters stand a little off the wall, louvres showing.
    if leaves:
        for s, e in ((-1, a), (1, c)):
            p, q = (e - 0.5, e - 0.04) if s < 0 else (e + 0.04, e + 0.5)
            w.slab('paint', p, q, y, y + high * 0.97, 0.16, PALE, 0.08)
            for k in range(int(high / 0.16)):
                w.quad('paint', p + 0.06, q - 0.06, y + 0.08 + k * 0.16, y + 0.12 + k * 0.16, 0.17, '#a3adc6')


def lattice(w, u0, u1, y0, y1, detail):
    """The tall white screens of crossed bars beside the corner windows."""
    w.quad('paint', u0, u1, y0, y1, 0.04, '#5a211f')
    if detail == 2:
        return
    n = round((y1 - y0) / 0.55)
    s, m = (y1 - y0) / n, (u0 + u1) / 2
    for k in range(n):
        y = y0 + k * s
        for a, c in ((u0, m), (m, u1)):
            if detail:
                w.quad('paint', a + 0.08, c - 0.08, y + s * 0.4, y + s * 0.6, 0.06, WHITE)
                continue
            for h0, h1 in ((y, y + s), (y + s, y)):
                w.b.face('paint', [w.at(a + 0.05, h0 - 0.05, 0.09), w.at(c - 0.05, h1 - 0.05, 0.09), w.at(c - 0.05, h1 + 0.05, 0.09), w.at(a + 0.05, h0 + 0.05, 0.09)], WHITE)
    for u in (u0, m, u1):
        w.slab('paint', u - 0.05, u + 0.05, y0, y1, 0.1, WHITE)


def canopy(w, u0, u1, y, out=0.75):
    """A thin slab over the upper windows."""
    w.slab('render', u0, u1, y, y + 0.09, out, '#b9b4a8')
    w.slab('render', u0 + 0.1, u1 - 0.1, y - 0.1, y, out * 0.7, OCHRE)


def urn(w, u, y, detail):
    """The white vase on a raised piece of parapet."""
    x, y0, z = w.at(u, y, 0.22)
    lathe(w.b, 'render', x, z, [(0.12, y0), (0.24, y0 + 0.1), (0.1, y0 + 0.2), (0.32, y0 + 0.62), (0.26, y0 + 0.9), (0.1, y0 + 1.0), (0.2, y0 + 1.1)], (10, 6, 4)[detail], WHITE)


def bands(w, detail, front, u0=0.0, u1=None):
    """The courses that run round the whole palace."""
    u1 = w.length if u1 is None else u1
    w.slab('render', u0, u1, 0.0, 0.42, 0.08, OCHRE)
    w.slab('render', u0 - 0.3, u1 + 0.3, 5.95, 6.6, 0.3, OCHRE)
    if front:
        arches(w, u0 - 0.35, u1 + 0.35, 7.0, 0.72, 0.4, detail)
    else:
        w.slab('render', u0 - 0.3, u1 + 0.3, 7.1, 7.72, 0.3, OCHRE)
    w.slab('render', u0 - 1.0, u1 + 1.0, 7.72, 7.9, 1.05, '#c9b48d')
    w.slab('render', u0 - 0.2, u1 + 0.2, 7.9, 8.3, 0.24, OCHRE)
    w.slab('render', u0 - 0.35, u1 + 0.35, 11.25, 11.5, 0.42, OCHRE)
    w.slab('render', u0 - 0.5, u1 + 0.5, 11.5, 11.85, 0.6, OCHRE)
    if detail == 0:
        # Courses scored in the stucco.
        for k in range(14):
            y = 0.8 + k * 0.76
            if not (5.8 < y < 8.4):
                w.quad('render', u0, u1, y, y + 0.03, 0.012, '#6b2623')


def wing(w, detail):
    """One half of the front beside the middle: u from the outer end (0) to the middle (24.5)."""
    def put(m):
        return m if not w.flip else w.length - m
    span = lambda a, c: (min(put(a), put(c)), max(put(a), put(c)))
    # ---- the end pavilion, 11.5 m ----
    for a, c in ((2.4, 3.9), (7.5, 9.0)):
        lattice(w, *span(a, c), 0.6, 5.9, detail)
    shuttered(w, put(5.7), 3.75, 1.7, 2.1, detail, 0)
    if detail < 2:
        for a in (4.35, 7.05):
            x, y, z = w.at(put(a), 3.3, 0.3)
            column(w.b, x, y, z, 0.24, 2.7, detail, OCHRE)
    # The white porch over its door.
    p, q = span(1.7, 9.6)
    w.slab('render', p, q, 2.85, 3.05, 2.5, WHITE)
    w.slab('render', *span(3.4, 8.0), 3.05, 3.75, 1.9, WHITE)
    if detail < 2:
        for a in (3.7, 7.7):
            for d in (1.7,):
                x, y, z = w.at(put(a), -0.9, d)
                w.b.box('render', (x, y + 1.88, z), (0.55, 3.75, 0.55), WHITE, w.yaw)
        shuttered(w, put(5.7), 0.05, 1.6, 2.5, detail, door=True)
    shuttered(w, put(5.7), 8.65, 1.5, 1.9, detail)
    for a in (3.7, 7.7):
        shuttered(w, put(a), 8.65, 0.8, 1.35, detail, 0)
        if detail == 0:
            # A crown in relief over each side window, and a rosette at the corners.
            for k in range(3):
                w.slab('render', put(a) - 0.3 + k * 0.23, put(a) - 0.16 + k * 0.23, 10.2, 10.42 + (k == 1) * 0.1, 0.07, WHITE)
            w.slab('render', put(a) - 0.32, put(a) + 0.32, 10.12, 10.2, 0.08, WHITE)
    canopy(w, *span(3.0, 8.4), 10.85)
    # ---- the plainer stretch ----
    shuttered(w, put(19.4), 0.05, 1.25, 2.5, detail, door=True)
    shuttered(w, put(23.4), 0.05, 0.95, 2.5, detail, door=True)
    if detail < 2:
        for k in range(3):
            w.slab('stone', put(19.4) - 1.1 - k * 0.3, put(19.4) + 1.1 + k * 0.3, -0.9, -0.05 - k * 0.28, 0.35 + k * 0.35, '#77787a')
    a, c = span(16.6, 21.6)
    # The oriel in the middle: a balcony between two ochre posts.
    m = (a + c) / 2
    w.slab('render', m - 1.45, m + 1.45, 3.0, 3.95, 0.75, RED)
    w.slab('render', m - 1.7, m + 1.7, 5.72, 5.98, 0.95, OCHRE)
    w.slab('render', m - 1.15, m + 1.15, 2.75, 3.0, 0.5, '#6b2623')
    if detail < 2:
        for d in (-1.3, 1.3):
            w.slab('render', m + d - 0.16, m + d + 0.16, 3.95, 5.72, 0.75, OCHRE, 0.45)
        w.slab('render', m - 1.45, m + 1.45, 3.95, 4.05, 0.8, OCHRE)
    shuttered(w, m, 4.0, 1.3, 1.75, detail, 0)
    for d in (-2.55, 2.55):
        shuttered(w, m + d, 4.0, 1.15, 1.75, detail)
    # The eight-sided windows near both ends.
    for a in (13.2, 23.9):
        u, r = put(a), 0.55
        for g, out, mat, col in ((0.16, 0.05, 'paint', WHITE), (0.0, 0.07, 'glass', GLASS)):
            w.b.face(mat, [w.at(u + (r + g) * math.cos(math.pi * (k + 0.5) / 4), 4.85 + (r + g) * 1.25 * math.sin(math.pi * (k + 0.5) / 4), out) for k in range(8)], col)
    # Five tall casements in a row upstairs, under one canopy.
    for k in range(5):
        shuttered(w, put(15.2 + k * 1.72), 8.55, 1.15, 2.05, detail, 0)
        if detail == 0 and k < 4:
            w.slab('paint', put(15.2 + (k + 0.5) * 1.72) - 0.2, put(15.2 + (k + 0.5) * 1.72) + 0.2, 8.6, 10.5, 0.2, PALE, 0.05)
    canopy(w, *span(13.9, 23.4), 10.85)
    # The gilded wings on the parapet, and the raised piece with its vase over the pavilion.
    if detail < 2:
        for s in (-1, 1):
            for k in range(4 if detail == 0 else 1):
                f = [(0.12 + k * 0.05, 12.42 - k * 0.09), (1.5 - k * 0.32, 12.62 - k * 0.12), (1.3 - k * 0.3, 12.5 - k * 0.12), (0.12, 12.3 - k * 0.09)]
                f = [w.at(put(18.6) + s * u, y, 0.13 + k * 0.01) for u, y in f]
                w.b.face('render', f if s < 0 else f[::-1], OCHRE)
        p = span(4.4, 7.0)
        w.slab('render', *p, 11.85, 13.35, 0.2, RED, -0.35)
        w.slab('render', p[0] - 0.2, p[1] + 0.2, 13.35, 13.6, 0.3, OCHRE, -0.4)
        urn(w, put(5.7), 12.05, detail)
    if detail == 0:
        # An air conditioner hangs by the south pavilion's window, as in the photo.
        if w.flip:
            x, y, z = w.at(put(9.9), 9.0, 0.3)
            w.b.box('paint', (x, y, z), (0.95, 0.62, 0.42), '#d9d6cc', w.yaw)
            w.b.tube('metal', w.at(put(9.9) - 0.12, 8.75, 0.52), 0.01, 0.01, 0.5, 4, '#777777')
        w.slab('render', put(0.55) - 0.05, put(0.55) + 0.05, 0.42, 11.2, 0.09, '#6b2623')


def portico(s, b, solid, base, detail):
    """The middle, 31.6 m wide: a red block with four great columns set in it, a pediment and a lantern."""
    half, room, face, back, top = 15.8, 9.3, 2.0, -1.4, 15.3
    walls = []
    for v0, v1 in ((-half, -room), (room, half)):
        w, _ = s.block(-13.0, face, v0, v1, top, 'render', RED, base)
        walls.append(w[1])
        for q in w:
            q.quad('stone', 0, q.length, -3.5, 0, 0, WHITE)
    s.block(-13.0, back, -room, room, 8.4, 'render', '#e9e5da', base, cap=False)
    upper, _ = s.block(-13.0, face, -room, room, top - 8.3, 'render', RED, base + 8.3, hard=False)
    w = Wall(b, s.p(face, half), s.p(face, -half), base)
    at = lambda v: half - v
    # The porch's ceiling and floor.
    c = [s.p(back, room), s.p(face, room), s.p(face, -room), s.p(back, -room)]
    b.face('render', [(x, base + 8.3, z) for x, z in reversed(c)], '#d8d2c2')
    b.face('stone', [(x, base + 0.02, z) for x, z in c], '#8e8d8a')
    if detail == 0:
        solid.face('collision', [(x, base + 0.02, z) for x, z in c])
    # ---- the wall behind the columns: three pink doors, a white gallery, five tall windows ----
    r = Wall(b, s.p(back, room), s.p(back, -room), base)
    r.slab('render', 0, r.length, 3.75, 4.95, 0.95, WHITE)
    r.slab('render', 0, r.length, 4.95, 5.1, 1.05, '#ffffff')
    for k in range(5):
        u = r.length / 2 + (k - 2) * 3.55
        if detail < 2:
            r.slab('render', u - 0.72, u + 0.72, 5.1, 7.75, 0.12, '#dcd6c6')
        r.quad('paint', u - 0.6, u + 0.6, 5.1, 7.6, 0.14, PINK)
        if detail == 0:
            for d in (-0.29, 0.29):
                r.quad(pane(r, u + d, 5, k), u + d - 0.2, u + d + 0.2, 5.6, 7.35, 0.16, GLASS)
    for k in range(3):
        u = r.length / 2 + (k - 1) * 3.55
        r.slab('render', u - 0.98, u + 0.98, 0.0, 3.3, 0.14, WHITE)
        r.quad('paint', u - 0.82, u + 0.82, 0.05, 2.45, 0.16, PINK)
        r.quad('lattice', u - 0.82, u + 0.82, 2.6, 3.1, 0.16, '#b06a56')
        if detail == 0:
            for d in (-0.42, 0.42):
                for y0, y1 in ((0.25, 1.0), (1.2, 2.25)):
                    r.slab('paint', u + d - 0.27, u + d + 0.27, y0, y1, 0.19, '#c08c77', 0.16)
            r.quad('paint', u - 0.015, u + 0.015, 0.05, 2.45, 0.18, '#7c4a3c')
    if detail == 0:
        # The three bronze roundels on the gallery's front, and lamps hanging in the porch.
        for k in range(3):
            u = r.length / 2 + (k - 1) * 3.55
            b.face('gilt', [r.at(u + 0.17 * math.cos(q * math.tau / 10), 4.35 + 0.17 * math.sin(q * math.tau / 10), 0.97) for q in range(10)], '#6d5a34')
        for k in range(4):
            x, y, z = r.at(r.length / 2 + (k - 1.5) * 3.55, 6.9, 2.1)
            b.tube('metal', (x, y + 0.35, z), 0.015, 0.015, 1.05, 4, '#40372c')
            b.tube('lamp', (x, y, z), 0.16, 0.1, 0.34, 8, '#f3e9cc')
    # ---- the four great columns, and half ones at the sides ----
    for v in (-room + 0.25, -5.45, -1.82, 1.82, 5.45, room - 0.25):
        x, y, z = w.at(at(v), 0, -0.85)
        n = (20, 10, 6)[detail]
        b.box('render', (x, y + 0.2, z), (1.5, 0.4, 1.5), OCHRE, w.yaw)
        lathe(b, 'render', x, z, [(0.72, y + 0.4), (0.74, y + 0.55), (0.62, y + 0.68), (0.66, y + 0.8), (0.55, y + 0.92), (0.56, y + 3.4), (0.47, y + 7.0)], n, OCHRE)
        lathe(b, 'render', x, z, [(0.52, y + 7.0), (0.52, y + 7.1), (0.46, y + 7.12), (0.56, y + 7.5), (0.72, y + 7.86)], n, OCHRE)
        b.box('render', (x, y + 7.98, z), (1.5, 0.24, 1.5), OCHRE, w.yaw)
        if detail == 0:
            # Flutes down the shaft, two rows of leaves and the scrolls of the capital.
            for k in range(20):
                a = (k + 0.5) * math.tau / 20
                e, t = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
                b.face('render', [(x + e[0] * q + t[0] * d, h, z + e[1] * q + t[1] * d) for q, h, d in ((0.566, y + 1.1, 0.035), (0.566, y + 1.1, -0.035), (0.482, y + 6.85, -0.03), (0.482, y + 6.85, 0.03))], '#b98634')
            for ring_, (h0, h1, q0, q1) in enumerate(((7.1, 7.42, 0.5, 0.66), (7.35, 7.72, 0.54, 0.76))):
                for k in range(10):
                    a = (k + 0.5 * ring_) * math.tau / 10
                    e, t = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
                    f = [(x + e[0] * q + t[0] * d, y + h, z + e[1] * q + t[1] * d) for q, h, d in ((q0, h0, 0.13), (q0, h0, -0.13), (q1, h1, -0.05), (q1, h1, 0.05))]
                    b.face('render', f, '#e8b956')
                    b.face('render', f[::-1], '#b98634')
            for du in (-0.6, 0.6):
                for dv in (-0.6, 0.6):
                    p = w.at(at(v) + du, 0, -0.85 + dv)
                    b.tube('render', (p[0], y + 7.55, p[2]), 0.13, 0.17, 0.32, 8, '#e8b956')
            solid.tube('collision', (x, y, z), 0.6, 0.55, 3, 8)
    # ---- the two red flanks: a round-headed niche with a lamp, and five white reliefs over it ----
    for side in (-1, 1):
        m = at(side * (room + half) / 2)
        for g, out, col in ((0.42, 0.1, OCHRE), (0.0, 0.13, '#6b2623')):
            w.arch('render', m, 1.0 - g * 0.3, 1.9 + g * 2, 2.7, out, col, 12)
        if detail < 2:
            w.slab('render', m - 1.5, m + 1.5, 0.75, 1.0, 0.45, RED)
            x, y, z = w.at(m, 1.0, 0.3)
            lathe(b, 'render', x, z, [(0.42, y), (0.36, y + 0.2), (0.2, y + 1.5), (0.26, y + 1.62), (0.12, y + 1.7)], 8, OCHRE)
            b.tube('lamp', (x, y + 1.7, z), 0.14, 0.2, 0.36, 8, '#dfe6ee')
        w.slab('render', m - 2.35, m + 2.35, 6.1, 7.75, 0.12, OCHRE)
        w.quad('render', m - 2.2, m + 2.2, 6.25, 7.6, 0.13, RED)
        for k in range(5):
            u = m + (k - 2) * 0.86
            w.arch('render', u, 6.35, 0.62, 0.8, 0.16, WHITE, 6)
            if detail == 0:
                # A small standing figure in relief.
                w.slab('render', u - 0.1, u + 0.1, 6.42, 6.95, 0.2, '#d9d5c9', 0.16)
                b.face('render', [w.at(u + 0.09 * math.cos(q * math.tau / 8), 7.07 + 0.1 * math.sin(q * math.tau / 8), 0.2) for q in range(8)], '#d9d5c9')
    # ---- over the columns: beam, arches, a deep eave, a cornice, then the pediment ----
    w.slab('render', -0.2, w.length + 0.2, 7.95, 8.3, 0.25, OCHRE)
    arches(w, -0.3, w.length + 0.3, 8.3, 1.15, 0.4, detail, 0.86)
    w.slab('render', -1.6, w.length + 1.6, 9.45, 9.62, 1.75, '#d6c7a4')
    w.slab('render', -0.5, w.length + 0.5, 9.62, 10.0, 0.7, OCHRE)
    w.slab('render', -0.3, w.length + 0.3, 10.0, 10.5, 0.45, OCHRE)
    mid = w.length / 2
    w.gable('render', mid - 10.4, mid + 10.4, 10.62, 3.6, 0.35, RED, OCHRE)
    for g, out, mat, col in ((0.42, 0.42, 'render', OCHRE), (0.0, 0.45, 'glass', GLASS)):
        f = [(-2.1 - g * 2, 0), (0, -0.72 - g), (2.1 + g * 2, 0), (0, 0.72 + g)]
        b.face(mat, [w.at(mid + u, 12.0 + y, out) for u, y in f], col)
    if detail == 0:
        for k in range(-4, 5):
            h = 0.72 * (1 - abs(k) * 0.42 / 2.1) - 0.02
            w.quad('paint', mid + k * 0.42 - 0.02, mid + k * 0.42 + 0.02, 12.0 - h, 12.0 + h, 0.47, WHITE)
        for k in (-0.36, 0, 0.36):
            q = 2.1 * (1 - abs(k) / 0.72)
            w.quad('paint', mid - q, mid + q, 12.0 + k - 0.02, 12.0 + k + 0.02, 0.47, WHITE)
        for k in range(5):
            w.quad('render', 0.4, w.length - 0.4, 10.9 + k * 0.68, 10.94 + k * 0.68, 0.015, '#6b2623')
    for u in (mid - 10.2, mid + 10.2):
        w.slab('render', u - 1.5, u + 1.5, 12.0, 13.4, 0.1, OCHRE)
        w.quad('glass', u - 1.15, u + 1.15, 12.25, 13.1, 0.12, GLASS)
        if detail == 0:
            for k in range(7):
                w.quad('paint', u - 1.15 + k * 0.37, u - 1.09 + k * 0.37, 12.25, 13.1, 0.14, WHITE)
            for k in range(3):
                w.quad('paint', u - 1.15, u + 1.15, 12.25 + k * 0.4, 12.3 + k * 0.4, 0.14, WHITE)
    # The top of the block, all round.
    ring = [s.p(-13.0, half), s.p(face, half), s.p(face, -half), s.p(-13.0, -half)]
    for a, c in zip(ring, ring[1:] + ring[:1]):
        q = Wall(b, a, c, base)
        q.slab('render', -0.25, q.length + 0.25, 14.0, 14.3, 0.3, OCHRE)
        q.slab('render', 0, q.length, 15.3, 15.7, 0.06, RED, -0.35)
        q.slab('render', -0.12, q.length + 0.12, 15.7, 15.95, 0.18, OCHRE, -0.45)
    for v in (-half + 0.75, half - 0.75):
        w.slab('render', at(v) - 0.7, at(v) + 0.7, 15.95, 16.2, 0.2, OCHRE, -0.8)
    # The lantern over the pediment, with its blue eave, and the flag on top.
    lant, _ = s.block(-2.6, 1.6, -2.9, 2.9, 2.9, 'render', RED, base + 14.2, hard=False)
    q = lant[1]
    q.slab('render', 0, 0.75, 0, 2.9, 0.12, OCHRE)
    q.slab('render', q.length - 0.75, q.length, 0, 2.9, 0.12, OCHRE)
    q.slab('render', 1.2, q.length - 1.2, 1.0, 2.5, 0.1, OCHRE)
    q.quad('glass', 1.4, q.length - 1.4, 1.15, 2.35, 0.12, GLASS)
    if detail == 0:
        for k in range(8):
            q.quad('paint', 1.4 + k * (q.length - 2.8) / 7 - 0.03, 1.4 + k * (q.length - 2.8) / 7 + 0.03, 1.15, 2.35, 0.14, WHITE)
        for k in range(4):
            q.quad('paint', 1.4, q.length - 1.4, 1.15 + k * 0.4 - 0.03, 1.15 + k * 0.4 + 0.02, 0.14, WHITE)
    for l in lant:
        l.slab('paint', -0.7, l.length + 0.7, 2.62, 2.9, 0.7, BLUE)
        l.slab('render', -0.95, l.length + 0.95, 2.9, 3.05, 0.95, '#c9a27e', -3)
        l.slab('render', 0.6, l.length - 0.6, 3.05, 3.45, -0.5, OCHRE, -3)
    x, z = s.p(-0.5, 0)
    flag(b, x, z, base + 17.6, 6.2, detail)
    # ---- the steps, with the red carpet, and the terrace before them ----
    for k in range(5):
        f = s.p(face + 0.35 * (5 - k) / 2, 0)
        b.box('stone', (f[0], base - 0.9 + (k + 0.5) * 0.18, f[1]), (0.35 * (5 - k), 0.18, 2 * room - 0.4), '#6f7276', -s.angle)
        b.box('cloth', (f[0], base - 0.9 + (k + 1) * 0.18 + 0.01, f[1]), (0.35 * (5 - k) + 0.03, 0.02, 2.6), '#8e1f26', -s.angle, skip=('bottom',))
    if detail == 0:
        q = [s.p(face, room), s.p(face + 1.8, room), s.p(face + 1.8, -room), s.p(face, -room)]
        solid.face('collision', [(x, base + (0.02 if i in (0, 3) else -0.95), z) for i, (x, z) in enumerate(q)])
    return w


def garden(s, b, solid, base, ground, segments, detail, lists):
    """Flower walls, lawns, round beds with pots, the stone court, the drives and the fountain."""
    ring = CIVIC['presidentWall'][:-1]
    free = lambda p, m=1.5: inside(p, ring) and clearance(p, segments) > m
    def lay(mat, u0, u1, v0, v1, lift, colour, step=3.0):
        nu, nv = max(1, round((u1 - u0) / step)), max(1, round((v1 - v0) / step))
        for i in range(nu):
            for j in range(nv):
                q = [s.p(u0 + (u1 - u0) * a / nu, v0 + (v1 - v0) * c / nv) for a, c in ((i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j))]
                if all(free(p, 0.4) for p in q):
                    b.face(mat, [(x, ground(x, z) + lift, z) for x, z in q], colour)
    # The asphalt before the steps, the flagged walk through the lawn, and the stone court beyond.
    lay('tarmac', 3.8, 9.0, -41, 41, 0.08, '#ffffff')
    lay('slabs', 9.0, 24.0, -2.2, 2.2, 0.12, '#d9cdb8', 2.2)
    lay('slabs', 24.0, 34.0, -34, 34, 0.12, '#d9cdb8', 2.0)
    if detail < 2:
        for v in (-2.35, 2.2):
            lay('stone', 9.0, 24.0, v, v + 0.16, 0.14, '#7d7c7a')
        for v in (-12, 12):
            lay('stone', 24.0, 34.0, v - 0.45, v + 0.45, 0.135, '#7d7c7a')
        lay('stone', 24.0, 24.5, -34, 34, 0.135, '#7d7c7a')
    # Low red walls full of flowers, with the row of white discs, on both sides of the steps.
    for side in (-1, 1):
        n = (18, 9, 4)[detail]
        last = None
        for k in range(n + 1):
            f = k / n
            v = side * (10.6 + f * 30)
            u = 5.6 + 3.2 * math.sin(f * math.pi) * 0.6 + 2.6
            p = s.p(u, v)
            if last and free(p) and free(last):
                a, c = (last, p) if side < 0 else (p, last)
                w = Wall(b, c, a, min(ground(*a), ground(*c)))
                w.slab('render', 0, w.length, -0.3, 0.85, 0.16, RED, -0.16)
                w.slab('render', 0, w.length, 0.85, 0.95, 0.22, '#8c4038', -0.22)
                if detail == 0:
                    m = w.length / 2
                    for d in (-m * 0.5, m * 0.5):
                        b.face('render', [w.at(m + d + 0.13 * math.cos(q * math.tau / 10), 0.32 + 0.13 * math.sin(q * math.tau / 10), 0.175) for q in range(10)], WHITE)
                    Wall(solid, c, a, w.y).quad('collision', 0, w.length, -0.3, 0.95, 0.1, RED)
                    for q in range(4):
                        x, y, z = w.at(w.length * (q + 0.5) / 4, 0.8, -0.65)
                        flowers(b, x, y, z, 0.42, FLOWERS, 16, k * 7 + q + (side + 1) * 200)
            last = p
    # Two stone piers and a pair of Norfolk pines by the steps, as in the photo.
    for side in (-1, 1):
        p = s.p(8.2, side * 9.9)
        b.box('render', (p[0], ground(*p) + 0.45, p[1]), (0.8, 1.2, 1.3), '#a8463d', -s.angle)
        b.box('render', (p[0], ground(*p) + 1.1, p[1]), (1.0, 0.14, 1.5), WHITE, -s.angle)
        p = s.p(10.5, side * 11.2)
        if free(p):
            norfolk(b, p[0], ground(*p), p[1], 10.5, detail, seed=side)
            if detail == 0:
                solid.box('collision', (p[0], ground(*p) + 1.5, p[1]), (0.4, 3, 0.4))
        # A round flagged bed with a clipped tree in the middle and pots of flowers about it.
        c = s.p(16.5, side * 20.5)
        if detail < 2:
            y = max(ground(c[0] + dx, c[1] + dz) for dx in (-4, 4) for dz in (-4, 4)) + 0.14
            b.face('stone', [(c[0] + 4.6 * math.cos(-k * math.tau / 24), y, c[1] + 4.6 * math.sin(-k * math.tau / 24)) for k in range(24)], '#b7ab95')
            for k in range(18 if detail == 0 else 8):
                a = k * math.tau / (18 if detail == 0 else 8)
                x, z = c[0] + 4.4 * math.cos(a), c[1] + 4.4 * math.sin(a)
                b.tube('render', (x, y, z), 0.17, 0.25, 0.36, 8, '#8f3b2e')
                if detail == 0:
                    flowers(b, x, y + 0.32, z, 0.27, FLOWERS, 16, k + (side + 1) * 90)
                else:
                    b.blob('foliage', (x, y + 0.5, z), 0.27, '#8a5a2c', seed=k)
        clipped(b, c[0], ground(*c) + 3.1, c[1], 1.75, detail, squash=0.85, seed=side + 5)
        b.tube('wood', (c[0], ground(*c), c[1]), 0.2, 0.14, 1.9, 6, '#5b4632')
    # The round garden with its fountain, a drive about it with black and white kerbs.
    x, z = -3703, -4727
    h = ground(x, z)
    loop = lambda r, k, n: (x + r * 1.3 * math.cos(-k * math.tau / n), z + r * math.sin(-k * math.tau / n))
    n = (72, 36, 18)[detail]
    for k in range(n):
        a, c, d, e = loop(17.6, k, n), loop(17.6, k + 1, n), loop(12.4, k + 1, n), loop(12.4, k, n)
        if all(free(p, 0.2) and (p[0] - s.o[0]) * s.c + (p[1] - s.o[1]) * s.s > 25 for p in (a, c, d, e)):
            b.face('tarmac', [(p[0], ground(*p) + 0.09, p[1]) for p in (a, c, d, e)], '#ffffff')
    if detail < 2:
        n = 108 if detail == 0 else 36
        for r in (12.3, 17.7):
            for k in range(n):
                a, c = loop(r, k, n), loop(r, k + 1, n)
                m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
                if free(m, 0.8) and (m[0] - s.o[0]) * s.c + (m[1] - s.o[1]) * s.s > 25:
                    b.box('render', (m[0], ground(*m) + 0.1, m[1]), (math.dist(a, c), 0.24, 0.22), '#efece4' if k % 2 else '#26262a', math.atan2(-(c[1] - a[1]), c[0] - a[0]), skip=('bottom',))
    sides = (32, 16, 8)[detail]
    lathe(b, 'stone', x, z, [(5.2, h - 0.4), (5.2, h + 0.5), (5.35, h + 0.55), (5.35, h + 0.7), (4.6, h + 0.75), (4.6, h + 0.4)], sides, '#d8d2c4')
    b.face('glass', [(x + 4.6 * math.cos(-k * math.tau / sides), h + 0.52, z + 4.6 * math.sin(-k * math.tau / sides)) for k in range(sides)], '#ffffff')
    if detail < 2:
        lathe(b, 'stone', x, z, [(0.9, h + 0.4), (0.5, h + 0.9), (0.35, h + 1.7), (0.5, h + 1.85), (1.9, h + 2.2), (1.95, h + 2.34), (0.4, h + 2.2), (0.24, h + 2.5), (0.22, h + 3.1), (1.0, h + 3.35), (1.02, h + 3.45), (0.15, h + 3.4), (0.05, h + 4.0)], 16, '#cfc8b8')
        for k in range(16 if detail == 0 else 6):
            # Water arching from the rim to the middle.
            a = k * math.tau / (16 if detail == 0 else 6)
            last = None
            for t in range(9):
                f = t / 8
                p = (x + math.cos(a) * (4.2 - 2.6 * f), h + 0.55 + 6.4 * f * (1 - f), z + math.sin(a) * (4.2 - 2.6 * f))
                if last:
                    d = (-math.sin(a) * 0.012, math.cos(a) * 0.012)
                    b.face('cloth', [(last[0] - d[0], last[1], last[2] - d[1]), (last[0] + d[0], last[1], last[2] + d[1]), (p[0] + d[0], p[1], p[2] + d[1]), (p[0] - d[0], p[1], p[2] - d[1])], '#e9f3f8')
                last = p
    if detail == 0:
        solid.tube('collision', (x, h - 0.4, z), 5.3, 5.3, 1.2, 12)
        for k in range(36):
            p = loop(7.2, k, 36)
            flowers(b, p[0], ground(*p) + 0.06, p[1], 0.62, (FLOWERS[k % 3], FLOWERS[(k + 1) % 3]), 26, k + 700)
        for k in range(20):
            p = loop(19.6, k, 20)
            if free(p, 2):
                tree(s, lists, *p, (1.35 if k % 2 else 0.9), shrub=k % 5 > 0)
        for k in range(24):
            tree(s, lists, *s.p(-78, -64 + k * 5.2), 1.2)
        # White lamp posts along the terrace.
        for v in (-38, -26, 26, 38):
            p = s.p(9.8, v)
            if free(p):
                y = ground(*p)
                lathe(b, 'metal', *p, [(0.2, y), (0.16, y + 0.5), (0.06, y + 0.6), (0.05, y + 3.2)], 8, '#eceae4')
                for a in (0, math.pi):
                    b.tube('lamp', (p[0] + 0.28 * math.cos(a), y + 3.1, p[1] + 0.28 * math.sin(a)), 0.14, 0.09, 0.3, 8, '#f6f0dc')
                b.box('metal', (p[0], y + 3.05, p[1]), (0.6, 0.05, 0.05), '#eceae4')
                b.tube('lamp', (p[0], y + 3.25, p[1]), 0.16, 0.1, 0.34, 8, '#f6f0dc')
    for v in (-15, -9, 9, 15):
        p = s.p(36, v)
        if free(p, 1):
            flag(b, *p, ground(*p), 12, detail)


def gate(s, b, solid, ground, segments, detail):
    """The gate on Maharajgunj road: red towers ringed in white with lanterns, and the scalloped wall."""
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
    long = math.hypot(*d)
    e = (d[0] / long, d[1] / long)
    sides = (16, 10, 6)[detail]
    for side in (-1, 1):
        x, z = q[0] + e[0] * side * 5.6, q[1] + e[1] * side * 5.6
        h = ground(x, z)
        lathe(b, 'render', x, z, [(1.5, h - 0.4), (1.5, h + 0.55), (1.36, h + 0.65), (1.3, h + 0.9)], sides, '#efece4')
        lathe(b, 'render', x, z, [(1.16, h + 0.9), (0.9, h + 5.4)], sides, '#9d2f2a')
        for k in range(4):
            r = 1.17 - k * 0.075
            lathe(b, 'render', x, z, [(r, h + 1.35 + k * 1.15), (r + 0.1, h + 1.4 + k * 1.15), (r + 0.08, h + 1.62 + k * 1.15), (r - 0.04, h + 1.67 + k * 1.15)], sides, WHITE if k % 2 == 0 else OCHRE)
        lathe(b, 'render', x, z, [(0.9, h + 5.4), (1.25, h + 5.65), (1.25, h + 5.85), (0.8, h + 5.95)], sides, OCHRE)
        lathe(b, 'lamp', x, z, [(0.72, h + 5.95), (0.78, h + 6.95)], 8, '#f3f0e4')
        lathe(b, 'metal', x, z, [(1.2, h + 6.95), (1.05, h + 7.1), (0.3, h + 7.6), (0.12, h + 7.7), (0.14, h + 7.9), (0.02, h + 8.3)], sides, '#4c5254')
        if detail < 2:
            for k in range(8):
                a = (k + 0.5) * math.tau / 8
                b.box('metal', (x + 0.8 * math.cos(a), h + 6.45, z + 0.8 * math.sin(a)), (0.07, 1.0, 0.07), '#33383a')
        if detail == 0:
            solid.tube('collision', (x, h - 0.3, z), 1.5, 1.2, 4, 8)
        # Gates of black iron, gilt at the tips, folded back along the drive.
        if detail < 2:
            l = math.hypot(*way)
            for k in range(16 if detail == 0 else 5):
                f = 0.3 + k * 4.2 / (15 if detail == 0 else 4)
                p = (x - e[0] * side * 1.35 + way[0] / l * f, z - e[1] * side * 1.35 + way[1] / l * f)
                y = ground(*p)
                b.box('metal', (p[0], y + 1.35, p[1]), (0.045, 2.5, 0.045), '#1d1e20')
                b.tube('gilt', (p[0], y + 2.6, p[1]), 0.045, 0.0, 0.2, 4, '#d3a62c', cap=False)
    segs = segments
    boundary(s, ring + ring[:1], segs, clearance, 2.7, 'render', '#efebe1', '#f7f4ec', gates=[(*q, 6.5)], step=4.0)
    if detail == 0:
        # The crest of round scallops along the road.
        n = int(long / 0.95)
        for k in range(n):
            p = (p0[0] + e[0] * (k + 0.5) * long / n, p0[1] + e[1] * (k + 0.5) * long / n)
            if math.dist(p, q) < 6.9 or clearance(p, segs) < 0.7:
                continue
            i = math.floor((k + 0.5) / n * math.ceil(long / 4)) / math.ceil(long / 4)
            j = i + 1 / math.ceil(long / 4)
            a, c = [(p0[0] + d[0] * f, p0[1] + d[1] * f) for f in (i, j)]
            y = max(ground(*a), ground(*c)) + 2.86
            for flip in (1, -1):
                f = [(p[0] + e[0] * 0.44 * math.cos(g * math.pi / 7) * flip + e[1] * 0.1 * flip, y + 0.42 * math.sin(g * math.pi / 7), p[1] + e[1] * 0.44 * math.cos(g * math.pi / 7) * flip - e[0] * 0.1 * flip) for g in range(8)]
                b.face('render', f, '#f7f4ec')
                b.face('render', f[::-1], '#f7f4ec')
    # The white board with the name, on the lawn by the gate.
    p = (q[0] + e[0] * 13 + inward[0] * -0.2, q[1] + e[1] * 13 + inward[1] * -0.2)
    a, c = (p[0] + e[0] * 3.6, p[1] + e[1] * 3.6), (p[0] - e[0] * 3.6, p[1] - e[1] * 3.6)
    w = Wall(b, a, c, max(ground(*a), ground(*c)))
    if w.n[0] * inward[0] + w.n[1] * inward[1] > 0:
        w = Wall(b, c, a, w.y)
    w.slab('render', 0, w.length, -0.3, 2.75, 0.32, '#f4f1e8', 0.2)
    w.slab('render', -0.15, w.length + 0.15, 2.75, 2.9, 0.42, OCHRE, 0.1)
    if detail < 2:
        w.write('president', w.length / 2, 1.5, 0.62, 0.34, '#8b1f22')
        w.write('presidentEn', w.length / 2, 0.75, 0.36, 0.34, '#24344f')


def shital_niwas(detail, ground, solid, data, world, lists):
    b = Build()
    # u runs west to east here, so the front is the east wall at u = 0; v runs north to south.
    s = Site(b, solid, ground, SHITAL, SHITAL_TURN, detail)
    base = max(ground(*s.p(u, v)) for u in (-70, 0) for v in (-40, 40)) + 0.9
    # The front range stops short of the porch, which is open behind its columns.
    ranges = [(-14, 0, -40, -10, 11.85), (-14, 0, 10, 40, 11.85), (-56, -14, -29, -15.5, 11.85), (-56, -14, 22, 36, 11.85), (-70, -56, -29, 36, 11.85)]
    for i, (u0, u1, v0, v1, high) in enumerate(ranges):
        walls, y = s.block(u0, u1, v0, v1, high, 'render', RED, base)
        for k, w in enumerate(walls):
            w.yaw = -SHITAL_TURN
            w.quad('stone', 0, w.length, -3.5, 0, 0, WHITE)
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), y).quad('collision', 0, w.length, -3.5, 0, 0, RED)
            front = i < 2 and k == 1
            if front:
                continue
            else:
                bands(w, detail, i < 2 and k != 3)
                n = max(1, round((w.length - 2) / 3.9))
                for f in range(n):
                    u = 1 + (w.length - 2) * (f + 0.5) / n
                    shuttered(w, u, 0.6, 1.2, 2.2, detail)
                    shuttered(w, u, 4.0, 1.25, 1.75, detail)
                    shuttered(w, u, 8.6, 1.25, 2.0, detail)
                    if detail < 2:
                        canopy(w, u - 1.2, u + 1.2, 10.75, 0.6)
        for w in walls:
            w.slab('render', 0, w.length, high, high + 0.85, 0.05, RED, -0.3)
            w.slab('render', -0.12, w.length + 0.12, high + 0.85, high + 1.1, 0.16, OCHRE, -0.42)
    # The whole front as one line, for what is measured along it.
    w = Wall(b, s.p(0, 40), s.p(0, -40), base)
    bands(w, detail, True, 0, 24.2)
    bands(w, detail, True, w.length - 24.2, w.length)
    for flip in (False, True):
        w.flip = flip
        wing(w, detail)
    portico(s, b, solid, base, detail)
    # The two little blue-roofed lanterns on the wings, vents and a mast.
    for v in (-24.5, 24.5):
        box, _ = s.block(-10, -4.5, v - 3.2, v + 3.2, 1.75, 'render', RED, base + 12.6, hard=False)
        for q in box:
            for k in range(int(q.length / 0.7)):
                if detail == 0:
                    q.quad('paint', 0.3 + k * 0.7, 0.6 + k * 0.7, 1.1, 1.4, 0.04, '#2a1a18')
            q.slab('paint', -0.8, q.length + 0.8, 1.75, 1.95, 0.8, BLUE)
        s.hip(-10, -4.5, v - 3.2, v + 3.2, base + 14.75, 0.7, 0.85, '#3f6f96', BLUE, mat='metal')
        x, z = s.p(-7, v)
        b.tube('metal', (x, base + 15.3, z), 0.04, 0.02, 2.4, 5, '#8c9094')
    segments = world.near((-3900, -4860, -3550, -4580), 10)
    garden(s, b, solid, base, ground, segments, detail, lists)
    gate(s, b, solid, ground, segments, detail)
    return b
