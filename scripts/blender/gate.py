# New Road Gate (न्यूरोड गेट).
#
# Measured: the plan. OpenStreetMap's "gatehouse" way 1250235955 gives a 4.8 m deep, 20 m long gate
# on four piers: an 8 m road opening between two side arches of about 2 m.
# ESTIMATED from photos (references/new-road-gate), scaled by that 8 m opening, say ±15%: every
# height, the sizes of the turrets and carvings, and all colours. The carvings are simplified
# shapes, not copies.
import math
from common import Build, chance

WHITE, TRIM, TILE_RED, VALANCE = '#e6e2d8', '#cfc9bc', '#7a4636', '#9c2226'
WOOD, DARK_WOOD, BLUE, GILT = '#4a2f22', '#231a16', '#1f5f9c', '#d9a828'

# The span, from the north end to the south end, and its depth along the road (from the OSM way).
NORTH = (-0.4, -3.45)
SOUTH_END = (-2.45, 16.45)
DEPTH = 4.8
PIERS = [(0.0, 1.9), (4.0, 5.9), (13.9, 15.7), (18.0, 20.3)]
SIDE_CLEAR, MAIN_CLEAR = 4.4, 6.0  # estimated
EAVE, PARAPET, TOP = 8.2, 8.7, 9.6  # estimated


class Frame:
    """u along the span, y up, n out of the east face."""

    def __init__(self, gx, gz, ground):
        ax, az = gx + NORTH[0], gz + NORTH[1]
        bx, bz = gx + SOUTH_END[0], gz + SOUTH_END[1]
        self.length = math.hypot(bx - ax, bz - az)
        self.u = ((bx - ax) / self.length, (bz - az) / self.length)
        self.n = (self.u[1], -self.u[0])  # east of a span running south
        self.o = (ax, az)
        self.base = ground(ax + self.u[0] * self.length / 2, az + self.u[1] * self.length / 2)
        self.yaw = math.atan2(self.n[0], self.n[1])  # turns a box's +z onto n

    def at(self, u, y, n=0.0):
        return (self.o[0] + self.u[0] * u + self.n[0] * n, self.base + y, self.o[1] + self.u[1] * u + self.n[1] * n)


def block(b, f, mat, u0, u1, y0, y1, d, colour, n=0.0, skip=()):
    """A box spanning u0..u1, y0..y1, `d` deep, its middle n out from the gate's centre plane."""
    b.box(mat, f.at((u0 + u1) / 2, (y0 + y1) / 2, n), (u1 - u0, y1 - y0, d), colour, f.yaw, skip)


def head(b, f, u, y, side, facing):
    """A lion-like beast's head jutting from a corner of the lintel: rounded, with mane and jaws."""
    n = side * (DEPTH / 2 + 0.3)
    b.blob('paint', f.at(u - facing * 0.35, y + 0.12, n - side * 0.06), 0.46, BLUE, seed=1, squash=0.9)
    b.blob('paint', f.at(u, y + 0.04, n + side * 0.06), 0.42, '#ded9cc', seed=2, squash=0.85)
    b.blob('paint', f.at(u + facing * 0.34, y + 0.02, n + side * 0.1), 0.3, '#e8e2d2', seed=3, squash=0.75)
    block(b, f, 'paint', u + facing * 0.45 - 0.24, u + facing * 0.45 + 0.24, y - 0.34, y - 0.24, 0.36, '#d8d2c2', n + side * 0.1)
    block(b, f, 'paint', u + facing * 0.5 - 0.2, u + facing * 0.5 + 0.2, y - 0.23, y - 0.12, 0.3, '#a41f1c', n + side * 0.12)
    for k in range(5):
        x = u + facing * (0.3 + k * 0.08)
        block(b, f, 'paint', x - 0.018, x + 0.018, y - 0.2, y - 0.1, 0.04, '#f4f0e4', n + side * 0.29)
    for k in (-0.02, 0.3):
        b.blob('paint', f.at(u + facing * k, y + 0.2, n + side * 0.37), 0.1, '#f4f0e4', seed=4, squash=1)
        b.blob('paint', f.at(u + facing * k, y + 0.2, n + side * 0.45), 0.05, '#17141a', seed=5, squash=1)
    for k in range(7):
        a = k * 0.5 + 0.4
        b.blob('paint', f.at(u - facing * (0.25 + 0.3 * math.sin(a)), y + 0.1 + 0.4 * math.cos(a), n + side * 0.1), 0.14, '#2f6b4a' if k % 2 else BLUE, seed=k, squash=1)


def deity(b, f, u, y, side):
    """A seated figure in a blue niche."""
    n = side * DEPTH / 2
    block(b, f, 'paint', u - 0.55, u + 0.55, y - 0.14, y, 0.5, TRIM, n + side * 0.14)
    block(b, f, 'paint', u - 0.45, u + 0.45, y, y + 1.1, 0.1, BLUE, n + side * 0.04)
    block(b, f, 'paint', u - 0.34, u + 0.34, y, y + 0.28, 0.28, '#8f8a7c', n + side * 0.16)
    block(b, f, 'paint', u - 0.22, u + 0.22, y + 0.28, y + 0.72, 0.24, '#8f8a7c', n + side * 0.16)
    b.blob('paint', f.at(u, y + 0.9, n + side * 0.17), 0.19, '#8f8a7c', seed=u, squash=1)
    block(b, f, 'gilt', u - 0.11, u + 0.11, y + 1.04, y + 1.2, 0.16, GILT, n + side * 0.16)


def mask(b, f, u0, u1, y, side):
    """A blue panel with a many-toothed face."""
    n = side * DEPTH / 2
    mid = (u0 + u1) / 2
    block(b, f, 'paint', u0, u1, y, y + 1.0, 0.08, BLUE, n + side * 0.04)
    block(b, f, 'paint', mid - 0.45, mid + 0.45, y + 0.18, y + 0.82, 0.12, '#7a3a26', n + side * 0.1)
    block(b, f, 'paint', mid - 0.3, mid + 0.3, y + 0.22, y + 0.36, 0.06, '#e8e2d0', n + side * 0.18)
    for k in (-0.22, 0.22):
        block(b, f, 'paint', mid + k - 0.1, mid + k + 0.1, y + 0.54, y + 0.72, 0.08, '#e8e2d0', n + side * 0.18)
    for k in (-1, 1):
        block(b, f, 'gilt', mid + k * 0.62 - 0.14, mid + k * 0.62 + 0.14, y + 0.25, y + 0.5, 0.08, GILT, n + side * 0.09)


def turret(b, f, u, detail):
    """The little tiled pavilion on top."""
    block(b, f, 'render', u - 1.05, u + 1.05, TOP, TOP + 1.5, 2.2, WHITE)
    for side in (-1, 1):
        block(b, f, 'paint', u - 0.55, u + 0.55, TOP + 0.35, TOP + 1.25, 0.08, DARK_WOOD, side * 1.14)
        if detail:
            for k in range(-2, 3):
                block(b, f, 'paint', u + k * 0.16 - 0.025, u + k * 0.16 + 0.025, TOP + 0.45, TOP + 1.15, 0.04, WOOD, side * 1.2)
    y0, y1 = TOP + 1.5, TOP + 2.35
    low = [(u - 1.45, -1.55), (u + 1.45, -1.55), (u + 1.45, 1.55), (u - 1.45, 1.55)]
    high = [(u - 0.45, -0.5), (u + 0.45, -0.5), (u + 0.45, 0.5), (u - 0.45, 0.5)]
    for k in range(4):
        a, c, hi_a, hi_c = low[k], low[(k + 1) % 4], high[k], high[(k + 1) % 4]
        b.face('tiles', [f.at(c[0], y0, c[1]), f.at(a[0], y0, a[1]), f.at(hi_a[0], y1, hi_a[1]), f.at(hi_c[0], y1, hi_c[1])], TILE_RED, uv=[(0, 0), (1.4, 0), (1, 0.7), (0.4, 0.7)])
    b.face('tiles', [f.at(p[0], y1, p[1]) for p in reversed(high)], TILE_RED)
    b.face('paint', [f.at(p[0], y0 - 0.02, p[1]) for p in low], DARK_WOOD)
    b.tube('gilt', f.at(u, y1, 0), 0.22, 0.1, 0.3, 8, GILT)
    b.tube('gilt', f.at(u, y1 + 0.3, 0), 0.13, 0.02, 0.55, 8, GILT)


def gate(detail, ground, gx, gz):
    """detail 0 is everything, 1 the masonry and roofs, 2 the silhouette."""
    f, b = Frame(gx, gz, ground), Build()
    end = f.length
    for i, (u0, u1) in enumerate(PIERS):
        block(b, f, 'render', u0, u1, 0, MAIN_CLEAR if i in (1, 2) else SIDE_CLEAR, DEPTH, WHITE, skip=('bottom', 'top'))
        if detail < 2:
            # Grime at the foot and a stone base.
            block(b, f, 'concrete', u0 - 0.05, u1 + 0.05, 0, 0.45, DEPTH + 0.1, '#8d877c', skip=('bottom',))
    # Over the side arches, and the deep beam over the road.
    for u0, u1 in ((0.0, 5.9), (13.9, end)):
        block(b, f, 'render', u0, u1, SIDE_CLEAR, MAIN_CLEAR, DEPTH, WHITE, skip=('top',))
    block(b, f, 'render', 0, end, MAIN_CLEAR, PARAPET, DEPTH - 0.02, WHITE)
    # The tiled canopy along both faces, and the parapet above.
    for side in (-1, 1):
        n0, n1 = side * DEPTH / 2, side * (DEPTH / 2 + 1.0)
        q = [f.at(-0.3, EAVE - 0.05, n1), f.at(end + 0.3, EAVE - 0.05, n1), f.at(end + 0.3, PARAPET + 0.05, n0), f.at(-0.3, PARAPET + 0.05, n0)]
        uv = [(0, 0), (end / 2, 0), (end / 2, 0.6), (0, 0.6)]
        if side > 0:
            q, uv = [q[1], q[0], q[3], q[2]], [uv[1], uv[0], uv[3], uv[2]]
        b.face('tiles', q, TILE_RED, uv=uv)
        under = [f.at(-0.3, EAVE - 0.1, n1), f.at(end + 0.3, EAVE - 0.1, n1), f.at(end + 0.3, EAVE - 0.1, n0), f.at(-0.3, EAVE - 0.1, n0)]
        b.face('paint', under if side > 0 else list(reversed(under)), DARK_WOOD)
        block(b, f, 'paint', -0.3, end + 0.3, EAVE - 0.3, EAVE - 0.08, 0.05, VALANCE, n1)
    block(b, f, 'render', 0, end, PARAPET, TOP, DEPTH - 1.0, WHITE)
    block(b, f, 'render', -0.1, end + 0.1, TOP - 0.1, TOP, DEPTH - 0.8, TRIM)
    for u in (3.2, end - 3.2):
        turret(b, f, u, detail == 0)
    # The round-topped crest in the middle.
    for side in (-1, 1):
        n = side * (DEPTH / 2 - 0.45)
        arc = [f.at(end / 2 + 0.95 * math.cos(a), TOP + 0.95 * math.sin(a), n) for a in [k * math.pi / 8 for k in range(9)]]
        b.face('render', list(reversed(arc)) if side > 0 else arc, WHITE)
        block(b, f, 'gilt', end / 2 - 0.3, end / 2 + 0.3, TOP - 0.15, TOP + 0.5, 0.1, GILT, n + side * 0.06)
    if detail == 2:
        return b
    for side in (-1, 1):
        # Corner beasts under the beam, two tiers, looking into the opening.
        head(b, f, 6.3, MAIN_CLEAR + 0.55, side, 1)
        head(b, f, 13.5, MAIN_CLEAR + 0.55, side, -1)
        head(b, f, 6.0, MAIN_CLEAR - 0.4, side, 1)
        head(b, f, 13.8, MAIN_CLEAR - 0.4, side, -1)
        for u0, u1 in ((0.6, 3.4), (end - 3.4, end - 0.6)):
            mask(b, f, u0, u1, MAIN_CLEAR + 0.45, side)
        if detail:
            continue
        # Figures on the four piers, and an eye painted below each.
        for u0, u1 in PIERS:
            u = (u0 + u1) / 2
            deity(b, f, u, 3.1, side)
            n = side * (DEPTH / 2 + 0.02)
            block(b, f, 'paint', u - 0.4, u + 0.4, 1.5, 1.68, 0.02, '#f2eee4', n)
            block(b, f, 'paint', u - 0.11, u + 0.11, 1.48, 1.7, 0.04, '#1b1b20', n)
            block(b, f, 'paint', u - 0.5, u + 0.5, 1.8, 1.87, 0.03, '#1b1b20', n)
        # Carved struts leaning out under the eave, small brackets along the beam.
        for u in (0.3, 3.7, 6.2, end - 6.2, end - 3.7, end - 0.3):
            for k, colour in enumerate((BLUE, GILT, '#2f7a4a', VALANCE, BLUE, '#e0dccf')):
                y = MAIN_CLEAR + 0.3 + k * 0.29
                block(b, f, 'paint', u - 0.16, u + 0.16, y, y + 0.29, 0.14, colour, side * (DEPTH / 2 + 0.06 + k * 0.1))
        u = 7.4
        while u < end - 7:
            block(b, f, 'paint', u - 0.05, u + 0.05, EAVE - 0.55, EAVE - 0.1, 0.55, WOOD, side * (DEPTH / 2 + 0.27))
            u += 0.85
        # Square tile motifs along the parapet, and tufts of weed that the photos all show.
        u = 4.9
        while u < end - 4.8:
            if abs(u - end / 2) > 1.2:
                n = side * (DEPTH / 2 - 0.49)
                block(b, f, 'gilt', u - 0.19, u + 0.19, PARAPET + 0.25, PARAPET + 0.63, 0.03, '#c9a23a', n)
                block(b, f, 'paint', u - 0.11, u + 0.11, PARAPET + 0.33, PARAPET + 0.55, 0.05, '#4f8a70', n)
            u += 1.05
        for k in range(14):
            u = 0.5 + chance(k, side) * (end - 1)
            b.blob('foliage', f.at(u, PARAPET + 0.05, side * (DEPTH / 2 + 0.3)), 0.12 + 0.16 * chance(side, k), '#6d7a35', seed=k)
    return b


def gate_collision(ground, gx, gz):
    f, b = Frame(gx, gz, ground), Build()
    for u0, u1 in PIERS:
        block(b, f, 'collision', u0, u1, -0.5, SIDE_CLEAR, DEPTH, '#ffffff', skip=('bottom',))
    block(b, f, 'collision', 0, f.length, MAIN_CLEAR, PARAPET, DEPTH, '#ffffff')
    return b
