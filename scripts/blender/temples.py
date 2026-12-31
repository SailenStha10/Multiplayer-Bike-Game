# Kathmandu Durbar Square (Basantapur).
#
# Measured: each monument's and palace wing's outline and angle (OpenStreetMap), and the ground.
# Which way the fronts face follows geotagged photos (references/square-survey); lanes wider than
# the real ones mean a few temples are drawn a little smaller than their outlines.
# ESTIMATED from the October 2024 photos in references/basantapur-views and references/gaddi-baithak:
# every height, the number of plinth steps and roofs where the photo could not be matched to a map
# outline, which side the door is on, colours and all carving. The nine-storey tower is not named
# in the map data: its spot is a guess. Carvings are simplified, not copies.
import math
from common import Build, chance, inside

WHITE = '#ffffff'
TIMBER, TIMBER_DARK, SHADOW = '#8a5a3c', '#5c3826', '#14100d'
RED, GILT, STONE, STONE_DARK = '#c0201f', '#e8b53a', '#b9bcc0', '#8b8d90'
ROOF = '#d9a590'


class Spot:
    """A place with a facing: u to the right of the front, v out of the front, y up."""

    def __init__(self, x, z, yaw, base):
        self.x, self.z, self.base, self.yaw = x, z, base, yaw
        self.u = (math.cos(yaw), -math.sin(yaw))
        self.v = (math.sin(yaw), math.cos(yaw))

    def at(self, u, y, v):
        return (self.x + self.u[0] * u + self.v[0] * v, self.base + y, self.z + self.u[1] * u + self.v[1] * v)

    def turned(self, side):
        """The same place, facing another of its four sides."""
        return Spot(self.x, self.z, self.yaw + side * math.pi / 2, self.base)

    def box(self, b, mat, u, y, v, w, h, d, colour=WHITE, skip=()):
        b.box(mat, self.at(u, y, v), (w, h, d), colour, self.yaw, skip)


def beam(b, mat, p, q, thick, colour=WHITE, sides=(0, 1, 2, 3)):
    """A square timber from one point to another. `sides` names the faces worth drawing."""
    dx, dy, dz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
    length = math.sqrt(dx * dx + dy * dy + dz * dz) or 1
    d = (dx / length, dy / length, dz / length)
    side = (-d[2], 0, d[0]) if abs(d[1]) < 0.99 else (1, 0, 0)
    n = math.hypot(side[0], side[2])
    s = (side[0] / n * thick / 2, 0, side[2] / n * thick / 2)
    up = (s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0])
    corner = lambda o, i, j: (o[0] + s[0] * i + up[0] * j, o[1] + s[1] * i + up[1] * j, o[2] + s[2] * i + up[2] * j)
    ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for k in sides:
        a, c = ring[k], ring[(k + 1) % 4]
        b.face(mat, [corner(p, *c), corner(p, *a), corner(q, *a), corner(q, *c)], colour, uv=[(0, 0), (thick, 0), (thick, length), (0, length)])


def lathe(b, mat, centre, profile, sides=12, colour=GILT):
    """A turned shape from (radius, height) pairs."""
    cx, cy, cz = centre
    ring = lambda r, h: [(cx + r * math.cos(-k * math.tau / sides), cy + h, cz + r * math.sin(-k * math.tau / sides)) for k in range(sides)]
    for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
        low, high = ring(r0, h0), ring(r1, h1)
        for k in range(sides):
            n = (k + 1) % sides
            b.face(mat, [low[k], low[n], high[n], high[k]], colour)


def pinnacle(b, at, size=1.0):
    p = [(0.55, 0), (0.6, 0.12), (0.34, 0.22), (0.5, 0.45), (0.52, 0.62), (0.3, 0.82), (0.16, 0.88), (0.27, 1.02), (0.2, 1.18), (0.07, 1.24), (0.13, 1.34), (0.05, 1.46), (0.025, 1.95), (0.0, 2.0)]
    lathe(b, 'gilt', at, [(r * size, h * size) for r, h in p])


# Where the scanned models go (the game places them): guardians, and the great Bhairav relief.
LIONS, STATUES = {}, {}


def lion(b, spot, u, y, v, size=1.0):
    """A seated guardian on its block. The animal itself is a scanned model."""
    spot.box(b, 'stone', u, y + 0.1 * size, v, 0.85 * size, 0.2 * size, 1.1 * size, STONE_DARK)
    x, up, z = spot.at(u, y + 0.2 * size, v)
    LIONS[(round(x, 1), round(z, 1))] = [round(x, 2), round(up, 2), round(z, 2), round(spot.yaw, 3), size]


def lattice(b, spot, u, y, face, w, h):
    """The carved screen in a window's opening: one flat face, painted by the game."""
    b.face('lattice', [spot.at(u - w / 2, y, face), spot.at(u + w / 2, y, face), spot.at(u + w / 2, y + h, face), spot.at(u - w / 2, y + h, face)], WHITE, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])


def window(b, spot, u, y, face, w, h, detail, gilt=False):
    """A carved Newar window: stepped frames, a lattice screen and long lintels."""
    wood = GILT if gilt else TIMBER
    mat = 'gilt' if gilt else 'wood'
    if detail == 2:
        lattice(b, spot, u, y, face + 0.03, w + 0.1, h + 0.1)
        return
    lattice(b, spot, u, y, face + 0.045, w, h)
    if detail == 1:  # from a little way off: the screen and its long lintel
        spot.box(b, mat, u, y + h + 0.11, face + 0.11, w + 0.62, 0.14, 0.22, wood, skip=('back', 'left', 'right'))
        spot.box(b, mat, u, y - 0.09, face + 0.1, w + 0.5, 0.13, 0.2, wood, skip=('back', 'left', 'right', 'bottom'))
        return
    for side in (-1, 1):
        spot.box(b, mat, u + side * (w / 2 + 0.06), y + h / 2, face + 0.09, 0.13, h + 0.14, 0.18, wood, skip=('back', 'top', 'bottom'))
    spot.box(b, mat, u, y + h + 0.11, face + 0.11, w + 0.62, 0.14, 0.22, wood, skip=('back',))
    spot.box(b, mat, u, y - 0.09, face + 0.12, w + 0.5, 0.13, 0.24, wood, skip=('back',))
    spot.box(b, mat, u, y + h + 0.24, face + 0.08, w + 0.3, 0.1, 0.16, TIMBER_DARK, skip=('back',))
    for side in (-1, 1):  # the carved wings beside the frame
        spot.box(b, mat, u + side * (w / 2 + 0.22), y + h * 0.68, face + 0.05, 0.2, h * 0.42, 0.09, TIMBER_DARK, skip=('back', 'top', 'bottom'))


def door(b, spot, y, face, w, h, detail, crest=('gilt', GILT)):
    spot.box(b, 'dark', 0, y + h / 2, face + 0.02, w, h, 0.04, SHADOW, skip=('back',))
    for k in range(3 if detail == 0 else 1):  # frame within frame
        grow, out = 0.07 + k * 0.13, face + 0.14 - k * 0.035
        for side in (-1, 1):
            spot.box(b, 'wood', side * (w / 2 + grow), y + h / 2 + grow / 2, out, 0.11, h + grow, 0.16, TIMBER if k % 2 == 0 else TIMBER_DARK)
        spot.box(b, 'wood', 0, y + h + grow, out, w + grow * 2 + 0.25, 0.11, 0.16, TIMBER if k % 2 == 0 else TIMBER_DARK)
    if detail < 2:  # the torana over it, gilt unless told otherwise
        r = w * 0.72
        arc = [spot.at(r * math.cos(k * math.pi / 10), y + h + 0.45 + r * 0.62 * math.sin(k * math.pi / 10), face + 0.2) for k in range(11)]
        b.face(crest[0], arc, crest[1])
        inner = [spot.at(r * 0.6 * math.cos(k * math.pi / 10), y + h + 0.47 + r * 0.38 * math.sin(k * math.pi / 10), face + 0.23) for k in range(11)]
        b.face('wood', inner, TIMBER_DARK)


def roof(b, spot, hw, hd, y, iw, idp, rise, detail, hip=True, tint=ROOF, fringe=RED):
    """One tiled roof from the eave rectangle (hw, hd) up to the inner one (iw, idp)."""
    low = [(-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd)]
    high = [(-iw, idp), (iw, idp), (iw, -idp), (-iw, -idp)]
    at = lambda p, h: spot.at(p[0], h, p[1])
    for k in range(4):
        a, c, ha, hc = low[k], low[(k + 1) % 4], high[k], high[(k + 1) % 4]
        run = math.dist(a, c)
        slope = math.hypot(math.dist(a, ha), rise)
        inset = (run - math.dist(ha, hc)) / 2
        b.face('tiles', [at(a, y), at(c, y), at(hc, y + rise), at(ha, y + rise)], tint, uv=[(0, 0), (run / 2, 0), ((run - inset) / 2, slope / 2), (inset / 2, slope / 2)])
        if detail == 0:  # ribs of rounded tiles running down the slope
            n = int(run / 0.6)
            for i in range(1, n):
                t = i / n
                p = at((a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t), y + 0.05)
                q = at((ha[0] + (hc[0] - ha[0]) * t, ha[1] + (hc[1] - ha[1]) * t), y + rise + 0.05)
                beam(b, 'tiles', p, q, 0.1, tint, sides=(1, 2, 3))
        if detail < 2 and hip:
            beam(b, 'tiles', at(a, y + 0.1), at(ha, y + rise + 0.1), 0.2, '#b98a78')
            lathe(b, 'gilt', at(a, y + 0.1), [(0.14, 0), (0.06, 0.2), (0.0, 0.45)], 6)
        # fascia board, and the red cloth fringe under it
        beam(b, 'wood', at(a, y - 0.07), at(c, y - 0.07), 0.14, TIMBER)
        if detail < 2:
            out = 1.012
            pa, pc = (a[0] * out, a[1] * out), (c[0] * out, c[1] * out)
            b.face('cloth', [at(pa, y - 0.36), at(pc, y - 0.36), at(pc, y - 0.08), at(pa, y - 0.08)], fringe)
            if detail == 0:
                n = int(run / 0.32)
                for i in range(n):
                    t0, t1 = i / n, (i + 1) / n
                    p0 = (pa[0] + (pc[0] - pa[0]) * t0, pa[1] + (pc[1] - pa[1]) * t0)
                    p1 = (pa[0] + (pc[0] - pa[0]) * t1, pa[1] + (pc[1] - pa[1]) * t1)
                    mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
                    b.face('cloth', [at(mid, y - 0.52), at(p1, y - 0.36), at(p0, y - 0.36)], '#d9a32a' if i % 4 == 0 else fringe)
    b.face('wood', [at(p, y - 0.02) for p in reversed(low)], TIMBER_DARK)
    b.face('tiles', [at(p, y + rise) for p in high], tint)


def struts(b, spot, hw, hd, y, reach, detail):
    """Carved timbers leaning out from the wall to hold the eave."""
    if detail == 2:
        return
    for side in range(4):
        s = spot.turned(side)
        half, out = (hw, hd) if side % 2 == 0 else (hd, hw)
        n = max(2, int(half * 2 / (0.85 if detail == 0 else 2.0)))
        for i in range(n + 1):
            u = -half + 0.15 + i * (2 * half - 0.3) / n
            foot, head = s.at(u, y - 1.25, out + 0.06), s.at(u, y - 0.1, out + reach * 0.82)
            beam(b, 'wood', foot, head, 0.13, TIMBER)
            if detail == 0:
                mid = tuple((a + c) / 2 for a, c in zip(foot, head))
                b.box('wood', mid, (0.2, 0.44, 0.2), TIMBER_DARK, spot.yaw + side * math.pi / 2)


def plinth(b, solid, spot, w, d, steps, rise, run, detail):
    """Stepped brick platforms with stone edges and a flight up the front. Returns the top."""
    for k in range(steps):
        hw, hd = w / 2 - k * run, d / 2 - k * run
        y = k * rise
        spot.box(b, 'oldbrick', 0, y + rise / 2 - 0.06, 0, hw * 2, rise - 0.12, hd * 2, WHITE, skip=('bottom', 'top'))
        spot.box(b, 'paving', 0, y + rise - 0.06, 0, hw * 2 + 0.14, 0.12, hd * 2 + 0.14, '#c3c6ca', skip=('bottom',))
        if solid is not None:
            spot.box(solid, 'collision', 0, y + rise / 2, 0, hw * 2, rise, hd * 2)
    top = steps * rise
    if steps > 1 and detail < 2:
        flight = max(2.2, w * 0.14)
        n = int(top / 0.22)
        front, back = d / 2 + 0.9, d / 2 - (steps - 1) * run
        for i in range(n):
            v = front - (front - back) * i / n
            h = (i + 1) * top / n
            spot.box(b, 'paving', 0, h - 0.11, v - (front - back) / n / 2, flight, 0.22, (front - back) / n + 0.05, '#b4b8bd', skip=('bottom',))
        for side in (-1, 1):
            beam(b, 'stone', spot.at(side * (flight / 2 + 0.2), 0.2, front), spot.at(side * (flight / 2 + 0.2), top + 0.2, back), 0.36, STONE)
            if detail == 0:
                lion(b, spot, side * (flight / 2 + 0.65), 0, front + 0.1, 1.1)
                lion(b, spot, side * (flight / 2 + 0.55), top * 0.5, (front + back) / 2 + 0.3, 0.7)
    return top


def pagoda(b, solid, spot, w, d, detail, tiers=3, steps=3, rise=0.7, run=0.6, body=0.62, ground_h=3.4, upper_h=1.7, gilt_top=False, open_hall=False):
    """A tiered temple on its stepped plinth, filling a footprint w by d."""
    top = plinth(b, solid, spot, w, d, steps, rise, run, detail)
    core = body if steps > 1 else 0.72
    hw, hd = max(1.1, (w / 2 - (steps - 1) * run) * core), max(1.1, (d / 2 - (steps - 1) * run) * core)
    y = top
    for k in range(tiers):
        h = ground_h if k == 0 else upper_h
        if k == 0 and open_hall:  # posts all round, as at Kasthamandap
            for side in range(4):
                s = spot.turned(side)
                half, out = (hw, hd) if side % 2 == 0 else (hd, hw)
                n = max(3, int(half * 2 / 2.4))
                for i in range(n + 1):
                    u = -half + i * 2 * half / n
                    s.box(b, 'wood', u, y + h / 2, out, 0.32, h, 0.32, TIMBER)
                    s.box(b, 'stone', u, y + 0.15, out, 0.46, 0.3, 0.46, STONE)
                    s.box(b, 'wood', u, y + h - 0.25, out, 0.9, 0.22, 0.4, TIMBER_DARK)
                    if solid is not None:
                        s.box(solid, 'collision', u, y + 1, out, 0.4, 2, 0.4)
            spot.box(b, 'brick', 0, y + h / 2, 0, hw * 0.9, h, hd * 0.9, WHITE)
        else:
            spot.box(b, 'brick', 0, y + h / 2, 0, hw * 2, h, hd * 2, WHITE, skip=('bottom', 'top'))
            if solid is not None and k == 0:
                spot.box(solid, 'collision', 0, y + h / 2, 0, hw * 2, h, hd * 2)
            for side in range(4):
                s = spot.turned(side)
                half, out = (hw, hd) if side % 2 == 0 else (hd, hw)
                s.box(b, 'wood', 0, y + 0.12, out + 0.05, half * 2 + 0.2, 0.24, 0.12, TIMBER)
                s.box(b, 'wood', 0, y + h - 0.14, out + 0.05, half * 2 + 0.2, 0.28, 0.14, TIMBER_DARK)
                if detail < 2:
                    for corner in (-1, 1):
                        s.box(b, 'wood', corner * half, y + h / 2, out, 0.22, h, 0.22, TIMBER)
                if k == 0:
                    wide = min(1.5, half * 0.7)
                    door(b, s, y + 0.24, out, wide, min(2.1, h - 1.2), detail)
                    for x in (-1, 1):
                        if half > 2:
                            window(b, s, x * half * 0.63, y + 0.9, out, min(1.0, half * 0.32), 1.1, detail)
                else:
                    n = max(1, int(half * 2 / 1.7))
                    for i in range(n):
                        window(b, s, -half + (i + 0.5) * 2 * half / n, y + 0.45, out, min(0.95, 2 * half / n * 0.55), h - 0.9, detail, gilt=gilt_top and k == tiers - 1)
        y += h
        last = k == tiers - 1
        reach = max(0.9, 1.9 - k * 0.3) * min(1.0, 0.45 + hw / 6)
        eu, ev = hw + reach, hd + reach
        iw, idp = (0.18, 0.18) if last else (hw * 0.74, hd * 0.74)
        lift = (max(1.5, hw * 0.72) if last else max(0.8, reach * 0.62))
        struts(b, spot, hw, hd, y, reach, detail)
        roof(b, spot, eu, ev, y, iw, idp, lift, detail, hip=True)
        y += lift
        hw, hd = iw if not last else hw, idp if not last else hd
    pinnacle(b, spot.at(0, y - 0.15, 0), 0.7 + min(w, 20) * 0.04)


def house(b, solid, spot, w, d, floors, detail, shops=False, centre_window=False):
    """A long brick range with rows of carved windows and a tiled roof."""
    storey = 2.9
    height = floors * storey
    spot.box(b, 'paving', 0, 0.2, 0, w + 0.6, 0.4, d + 0.6, '#b9bcc0', skip=('bottom',))
    spot.box(b, 'brick', 0, height / 2 + 0.4, 0, w, height, d, WHITE, skip=('bottom', 'top'))
    if solid is not None:
        spot.box(solid, 'collision', 0, height / 2, 0, w + 0.4, height, d + 0.4)
    for side in range(4):
        s = spot.turned(side)
        half, out = (w / 2, d / 2) if side % 2 == 0 else (d / 2, w / 2)
        for f in range(floors):
            y = 0.4 + f * storey
            s.box(b, 'wood', 0, y + 0.08, out + 0.06, half * 2 + 0.2, 0.16, 0.13, TIMBER_DARK)
            n = max(1, int(half * 2 / 2.3))
            bay = half * 2 / n
            for i in range(n):
                u = -half + (i + 0.5) * bay
                if f == 0:
                    if i % 2 == 0:
                        for x in (-0.5, 0.5):
                            s.box(b, 'wood', u + x, y + 1.15, out + 0.08, 0.18, 2.1, 0.16, TIMBER)
                        s.box(b, 'dark', u, y + 1.1, out + 0.02, 0.85, 2.0, 0.04, SHADOW, skip=('back',))
                        s.box(b, 'wood', u, y + 2.3, out + 0.1, 1.5, 0.18, 0.2, TIMBER)
                elif not (centre_window and side == 0 and f == 2 and abs(u) < bay * 1.6):
                    window(b, s, u, y + 0.85, out, min(1.0, bay * 0.45), 1.25, detail)
        if centre_window and side == 0:  # the wide triple window over the door, gilt in the middle
            for i, x in enumerate((-1.45, 0, 1.45)):
                window(b, s, x, 0.4 + storey * 2 + 0.7, out + 0.18, 1.05, 1.55, detail, gilt=i == 1)
    struts(b, spot, w / 2, d / 2, height + 0.4, 1.2, detail)
    roof(b, spot, w / 2 + 1.2, d / 2 + 1.2, height + 0.4, max(0.3, w / 2 - 1.2), max(0.3, d / 2 - 1.2), min(2.2, min(w, d) * 0.22), detail)


def tower(b, solid, spot, w, detail):
    """The nine-storey Basantapur tower: brick shaft, roofs stacked at the top."""
    y = 0.0
    for f in range(9):
        h = 2.75 if f < 5 else 2.4
        half = w / 2 * (1 if f < 4 else (0.9, 0.82, 0.72, 0.62, 0.52)[f - 4])
        spot.box(b, 'brick', 0, y + h / 2, 0, half * 2, h, half * 2, WHITE, skip=('bottom', 'top'))
        for side in range(4):
            s = spot.turned(side)
            s.box(b, 'wood', 0, y + 0.08, half + 0.06, half * 2 + 0.2, 0.16, 0.13, TIMBER_DARK)
            if f:
                n = 3 if f < 5 else 2
                for i in range(n):
                    window(b, s, -half + (i + 0.5) * 2 * half / n, y + 0.6, half, min(1.1, half * 0.42), 1.15, detail)
        y += h
        if f in (3, 5, 6, 7, 8):
            struts(b, spot, half, half, y, 1.0, detail)
            last = f == 8
            roof(b, spot, half + 1.5, half + 1.5, y, 0.18 if last else half * 0.75, 0.18 if last else half * 0.75, 2.0 if last else 0.8, detail)
            y += 2.0 if last else 0.35
    pinnacle(b, spot.at(0, y - 0.15, 0), 1.1)
    if solid is not None:
        spot.box(solid, 'collision', 0, 3, 0, w, 6, w)


def turret(b, solid, spot, w, detail):
    """One of the lower towers at the other corners of Lohan Chowk."""
    height = 12.6
    spot.box(b, 'brick', 0, height / 2, 0, w, height, w, WHITE, skip=('bottom', 'top'))
    for side in range(4):
        s = spot.turned(side)
        for f in range(1, 4):
            for x in (-w / 4, w / 4):
                window(b, s, x, f * 3.0 + 0.5, w / 2, 1.0, 1.2, detail)
    y = height
    for k, half in enumerate((w / 2, w / 2 * 0.72)):
        struts(b, spot, half, half, y, 1.0, detail)
        roof(b, spot, half + 1.3, half + 1.3, y, half * 0.7 if k == 0 else 0.18, half * 0.7 if k == 0 else 0.18, 0.9 if k == 0 else 1.9, detail)
        if k == 0:
            spot.box(b, 'brick', 0, y + 1.9, 0, half * 1.44, 2.0, half * 1.44, WHITE, skip=('bottom', 'top'))
            y += 2.9
        else:
            y += 1.9
    pinnacle(b, spot.at(0, y - 0.15, 0), 0.8)


def edges_of(ring, ground):
    """A Spot on the middle of each wall of an outline, facing out, and the wall's length."""
    ring = [p for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > 0.6]
    base = min(ground(x, z) for x, z in ring)
    for i, a in enumerate(ring):
        c = ring[(i + 1) % len(ring)]
        length = math.dist(a, c)
        nx, nz = (c[1] - a[1]) / length, -(c[0] - a[0]) / length
        mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        if inside((mx + nx * 0.1, mz + nz * 0.1), ring):
            nx, nz = -nx, -nz
        yield Spot(mx, mz, math.atan2(nx, nz), base), length


def cap(b, mat, ring, y, colour):
    """A flat top over an outline."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in ring]]):
        p = [ring[i] for i in tri]
        if (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) < 0:
            p = p[::-1]
        b.face(mat, [(x, y, z) for x, z in p], colour, uv=[(x / 3, z / 3) for x, z in p])


def panel(b, mat, s, u0, u1, y0, y1, out, colour=WHITE, k=2.0):
    b.face(mat, [s.at(u0, y0, out), s.at(u1, y0, out), s.at(u1, y1, out), s.at(u0, y1, out)], colour, uv=[(u0 / k, y0 / k), (u1 / k, y0 / k), (u1 / k, y1 / k), (u0 / k, y1 / k)])


def arch(b, mat, s, u, y, r, rise, out, colour):
    b.face(mat, [s.at(u + r * math.cos(k * math.pi / 10), y + rise * math.sin(k * math.pi / 10), out) for k in range(11)], colour)


def pediment(b, s, u, y, half, detail):
    """The triangular gable over an end of the palace."""
    white, shade = '#f7f6f1', '#dcd9d0'
    top = (u, y + half * 0.42)
    b.face('render', [s.at(u - half, y, 0.55), s.at(u + half, y, 0.55), s.at(top[0], top[1], 0.55)], white)
    if detail < 2:
        b.face('render', [s.at(u - half * 0.7, y + 0.25, 0.58), s.at(u + half * 0.7, y + 0.25, 0.58), s.at(u, y + half * 0.3, 0.58)], shade)
    for a, c in (((u - half - 0.25, y), top), (top, (u + half + 0.25, y))):
        b.face('render', [s.at(a[0], a[1], -0.3), s.at(a[0], a[1], 0.75), s.at(c[0], c[1], 0.75), s.at(c[0], c[1], -0.3)][::-1], white)
        beam(b, 'render', s.at(a[0], a[1], 0.62), s.at(c[0], c[1], 0.62), 0.28, white)


def gaddi_baithak(b, solid, ring, ground, detail):
    """Gaddi Baithak (1908), white neo-classical: rusticated ground floor, paired giant columns,
    tall arched windows with blue-green joinery, balustrade and gables. After the user's photos."""
    white, shade, joinery, pane = '#f7f6f1', '#dad7ce', '#3f6b7c', '#1d2b33'
    base = 0
    for s, length in edges_of(ring, ground):
        base = s.base
        half = length / 2
        panel(b, 'render', s, -half, half, -0.3, 13.0, 0, white)
        if solid is not None:
            solid.face('collision', [s.at(-half, -0.3, 0), s.at(half, -0.3, 0), s.at(half, 6, 0), s.at(-half, 6, 0)])
        for y, deep, tall in ((1.25, 0.22, 0.25), (4.75, 0.45, 0.35), (12.35, 0.6, 0.5), (13.05, 0.35, 0.3)):
            s.box(b, 'render', 0, y, deep / 2, length + deep * 2, tall, deep, white)
        if length < 2.4:
            continue
        if detail == 0:  # the grooves of the rusticated ground floor
            for k in range(6):
                panel(b, 'render', s, -half, half, 1.75 + k * 0.48, 1.8 + k * 0.48, 0.012, '#b9b6ae')
        n = max(1, round(length / 3.7))
        bay = length / n
        for i in range(n):
            u = -half + (i + 0.5) * bay
            # ground floor: small windows and doors
            tall = 2.4 if i % 3 == 1 else 1.7
            y = 4.2 - tall - (0 if tall > 2 else 0.35)
            panel(b, 'paint', s, u - 0.55, u + 0.55, y, y + tall, 0.04, joinery)
            if detail == 0:
                panel(b, 'glass', s, u - 0.4, u - 0.04, y + 0.15, y + tall - 0.15, 0.05, pane)
                panel(b, 'glass', s, u + 0.04, u + 0.4, y + 0.15, y + tall - 0.15, 0.05, pane)
                s.box(b, 'render', u, y + tall + 0.1, 0.1, 1.4, 0.16, 0.2, white)
            # the tall arched window of the hall
            w = min(1.0, bay * 0.3)
            if detail < 2:
                arch(b, 'render', s, u, 9.7, w + 0.28, w + 0.28, 0.03, white)
            panel(b, 'paint', s, u - w, u + w, 5.6, 9.7, 0.05, joinery)
            arch(b, 'paint', s, u, 9.7, w, w, 0.05, joinery)
            panel(b, 'glass', s, u - w + 0.12, u + w - 0.12, 5.75, 9.6, 0.07, pane)
            arch(b, 'glass', s, u, 9.7, w - 0.14, w - 0.14, 0.07, pane)
            if detail == 0:
                for x in (-w * 0.33, w * 0.33):
                    s.box(b, 'paint', u + x, 7.7, 0.1, 0.07, 3.9, 0.04, joinery, skip=('back',))
                for yy in (6.9, 8.3, 9.65):
                    s.box(b, 'paint', u, yy, 0.1, w * 2 - 0.2, 0.08, 0.04, joinery, skip=('back',))
        if detail < 2:  # columns in pairs between the windows
            for i in range(n + 1):
                u = -half + i * bay
                for x in ((0.42,) if i == 0 else (-0.42,) if i == n else (-0.36, 0.36)):
                    s.box(b, 'render', u + x, 5.25, 0.55, 0.62, 0.6, 0.62, white)
                    lathe(b, 'render', s.at(u + x, 5.55, 0.55), [(0.27, 0), (0.24, 0.2), (0.2, 6.1), (0.3, 6.35), (0.32, 6.6)], 12 if detail == 0 else 6, white)
        if detail == 0:  # balustrade along the parapet, and the low one at the foot
            u = -half + 0.2
            while u < half:
                lathe(b, 'render', s.at(u, 13.2, 0.2), [(0.09, 0), (0.05, 0.12), (0.12, 0.34), (0.05, 0.6), (0.08, 0.68)], 6, white)
                u += 0.45
            s.box(b, 'render', 0, 13.98, 0.2, length + 0.4, 0.18, 0.3, white)
            u = -half + 0.2
            while u < half:
                s.box(b, 'metal', u, 0.55, 1.5, 0.05, 1.1, 0.05, '#1c1d20')
                u += 0.24
            for y in (0.3, 1.02):
                s.box(b, 'metal', 0, y, 1.5, length, 0.06, 0.06, '#1c1d20')
        if 7 < length < 18:
            pediment(b, s, 0, 13.3, half - 0.3, detail)
        elif length >= 24:
            for u in (-half + 4.6, half - 4.6):
                pediment(b, s, u, 13.3, 4.2, detail)
    cap(b, 'concrete', ring, base + 13.05, '#b9b6ae')


def screen(b, s, u, y, w, h, detail, arched=False, out=0.0):
    """The dark carved screen of a window on the brick ranges, with a round head where asked."""
    b.face('lattice', [s.at(u - w / 2, y, 0.045 + out), s.at(u + w / 2, y, 0.045 + out), s.at(u + w / 2, y + h, 0.045 + out), s.at(u - w / 2, y + h, 0.045 + out)],
           '#d6c4b6', uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    if arched and detail == 0:
        r = w / 2
        for k in range(8):
            x0, x1 = -r + k * w / 8, -r + (k + 1) * w / 8
            y0, y1 = (y + h - r * 0.8 * (1 - math.sqrt(max(0, 1 - (x / r) ** 2))) for x in (x0, x1))
            b.face('wood', [s.at(u + x0, y0, 0.07 + out), s.at(u + x1, y1, 0.07 + out), s.at(u + x1, y + h, 0.07 + out), s.at(u + x0, y + h, 0.07 + out)], '#8a5c3e')
    if detail < 2:
        for side in (-1, 1):
            s.box(b, 'wood', u + side * (w / 2 + 0.08), y + h / 2, 0.09 + out, 0.16, h, 0.18, '#8a5c3e', skip=('back', 'top', 'bottom'))
            if detail == 0:  # a slim turned post within the jamb
                s.box(b, 'wood', u + side * (w / 2 - 0.05), y + h / 2, 0.11 + out, 0.07, h, 0.08, '#a97a54', skip=('back', 'top', 'bottom'))


def boards(b, s, u, y, w, h, detail):
    """The long lintel and sill that run out past a window on each side, stepped at the ends."""
    for edge, up in ((y - 0.09, -1), (y + h + 0.09, 1)):
        s.box(b, 'wood', u, edge, 0.11, w + 0.85, 0.17, 0.22, '#7c5238', skip=('back',))
        if detail == 0:
            # The carved band along the board: a strip of the lattice and its rosettes, repeated.
            run, out = (w + 0.75) / 2, 0.225
            b.face('lattice', [s.at(u - run, edge - 0.055, out), s.at(u + run, edge - 0.055, out), s.at(u + run, edge + 0.055, out), s.at(u - run, edge + 0.055, out)],
                   '#ffe8d4', uv=[(0, 0.42), (run * 4, 0.42), (run * 4, 0.58), (0, 0.58)])
            s.box(b, 'wood', u, edge + up * 0.13, 0.07, w + 0.55, 0.09, 0.14, '#5a3a28', skip=('back',))
            for side in (-1, 1):
                s.box(b, 'wood', u + side * (w / 2 + 0.3), edge - up * 0.17, 0.06, 0.18, 0.17, 0.11, '#6a442e', skip=('back',))


def plank_door(b, s, u, detail):
    """A door of dark planks with its battens, in a heavy frame."""
    for side in (-1, 1):
        panel(b, 'wood', s, u + min(0, side * 0.5), u + max(0, side * 0.5), 0.45, 2.35, 0.04, '#4a3224' if side < 0 else '#422c1f')
        s.box(b, 'wood', u + side * 0.6, 1.42, 0.09, 0.19, 1.95, 0.18, '#341f15', skip=('back',))
    s.box(b, 'wood', u, 2.46, 0.11, 1.75, 0.2, 0.22, '#341f15', skip=('back',))
    s.box(b, 'stone', u, 0.55, 0.24, 1.5, 0.14, 0.42, STONE_DARK, skip=('back', 'bottom'))
    if detail == 0:
        for y in (0.75, 1.45, 2.1):
            s.box(b, 'wood', u, y, 0.07, 0.96, 0.09, 0.06, '#21140d', skip=('back',))
        s.box(b, 'wood', u, 1.42, 0.065, 0.035, 1.9, 0.04, '#1a0f0a', skip=('back',))


def cornice(b, s, length, y, detail):
    """The stepped courses of moulded brick under a floor line, with their row of little blocks.
    Seen on the palace's brick walls; the sizes are estimates."""
    s.box(b, 'brick', 0, y - 0.19, 0.06, length, 0.09, 0.12, '#f0d8cc', skip=('back',))
    s.box(b, 'brick', 0, y + 0.23, 0.1, length, 0.08, 0.2, '#f6e4da', skip=('back',))
    if detail == 0:
        u = -length / 2 + 0.2
        while u < length / 2 - 0.15:
            s.box(b, 'brick', u, y - 0.3, 0.05, 0.13, 0.12, 0.1, '#d8bcae', skip=('back',))
            u += 0.34


def oriel(b, s, y, detail):
    """The carved window that stands out from the middle of a long range, on brackets, under its
    own little roof. An estimate: the form is the valley's usual one."""
    out, w, h = 0.5, 3.3, 1.55
    s.box(b, 'wood', 0, y - 0.14, out / 2, w + 0.3, 0.2, out + 0.1, '#3a2418', skip=('back',))
    s.box(b, 'wood', 0, y + h + 0.11, out / 2, w + 0.3, 0.2, out + 0.1, '#3a2418', skip=('back',))
    for side in (-1, 1):
        s.box(b, 'wood', side * w / 2, y + h / 2, out / 2, 0.13, h, out, '#6a442e', skip=('back',))
        beam(b, 'wood', s.at(side * 1.25, y - 0.85, 0.05), s.at(side * 1.45, y - 0.2, out), 0.14, '#4a2f1e')
    for k in (-1, 0, 1):
        screen(b, s, k * 1.05, y, 0.86, h, detail, arched=True, out=out)
    s.box(b, 'wood', 0, y - 0.01, out + 0.07, w, 0.1, 0.1, '#b0825a', skip=('back',))
    s.box(b, 'wood', 0, y + 0.42, out + 0.11, w, 0.08, 0.08, '#8a5c3e', skip=('back',))
    top, eave = y + h + 0.65, y + h + 0.2
    half = w / 2 + 0.35
    b.face('tiles', [s.at(-half, eave, out + 0.4), s.at(half, eave, out + 0.4), s.at(half - 0.3, top, 0.05), s.at(-half + 0.3, top, 0.05)],
           '#b09088', uv=[(0, 0), (half, 0), (half - 0.15, 0.5), (0.15, 0.5)])
    b.face('wood', [s.at(-half, eave - 0.01, 0.05), s.at(half, eave - 0.01, 0.05), s.at(half, eave - 0.01, out + 0.4), s.at(-half, eave - 0.01, out + 0.4)], TIMBER_DARK)


def gallery(b, s, length, y, detail):
    """A top floor of timber: one long band of carved screens between posts, standing a little
    proud of the brick."""
    w, h, out = length - 1.2, 1.3, 0.22
    s.box(b, 'wood', 0, y - 0.09, out / 2, w + 0.3, 0.17, out + 0.14, '#4a2f1e', skip=('back',))
    s.box(b, 'wood', 0, y + h + 0.09, out / 2, w + 0.3, 0.17, out + 0.14, '#4a2f1e', skip=('back',))
    n = max(2, int(w / 0.95))
    for i in range(n):
        u = -w / 2 + (i + 0.5) * w / n
        b.face('lattice', [s.at(u - w / n / 2, y, out), s.at(u + w / n / 2, y, out), s.at(u + w / n / 2, y + h, out), s.at(u - w / n / 2, y + h, out)],
               '#d6c4b6', uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for i in range(n + 1):
        s.box(b, 'wood', -w / 2 + i * w / n, y + h / 2, out + 0.03, 0.11, h, 0.1, '#8a5c3e', skip=('back', 'top', 'bottom'))
    s.box(b, 'wood', 0, y + 0.36, out + 0.09, w, 0.08, 0.08, '#b0825a', skip=('back',))


def brick_front(b, s, half, length, height, storey, detail):
    """A brick range as the photos show the palace's: small barred windows and plank doors below,
    spaced windows with long sills above, and a group of three arched ones in the middle at the top."""
    n = max(1, int(length / 3.0))
    bay = length / n
    grouped = length > 9
    first = int(abs(s.x * 7 + s.z * 3)) % 4
    # Not every range is the same on top: the longer ones without a middle window may be all timber.
    timbered = not grouped and length > 4.5 and first % 2 == 0
    for f in (1, 2):
        cornice(b, s, length, f * storey + 0.1, detail)
    if timbered:
        gallery(b, s, length, storey * 2 + 0.85, detail)
    for i in range(n):
        u = -half + (i + 0.5) * bay
        kind = (i + first) % 4
        if kind == 1:
            plank_door(b, s, u, detail)
        elif kind != 3:
            screen(b, s, u, 1.25, 0.55, 0.6, detail)
            s.box(b, 'wood', u, 1.95, 0.1, 1.15, 0.13, 0.2, '#341f15', skip=('back',))
            s.box(b, 'wood', u, 1.17, 0.1, 1.0, 0.11, 0.2, '#341f15', skip=('back',))
        w = min(0.8 if kind % 2 else 0.95, bay * 0.4)
        screen(b, s, u, storey + 0.95, w, 1.05, detail)
        boards(b, s, u, storey + 0.95, w, 1.05, detail)
        if not timbered and not (grouped and abs(u) < 2.6):
            w = min(0.7, bay * 0.35)
            screen(b, s, u, storey * 2 + 0.85, w, 1.1, detail, arched=True)
            boards(b, s, u, storey * 2 + 0.85, w, 1.1, detail)
    if grouped:
        oriel(b, s, storey * 2 + 0.7, detail)


def wing(b, solid, ring, ground, white, detail):
    """A range of the old palace: white stucco with dark balconies on the square, brick round the
    courtyards. Three floors of carved windows under a tiled roof."""
    mat, colour = ('render', '#f4f1e9') if white else ('brick', WHITE)
    height, storey = 9.9, 3.2
    base = 0
    for s, length in edges_of(ring, ground):
        base = s.base
        half = length / 2
        if white:
            panel(b, mat, s, -half, half, -0.3, height, 0, colour)
        else:
            # Darker with damp at the foot, and no two stretches quite one colour.
            m = max(1, int(length / 3.5))
            for i in range(m):
                u0, u1 = -half + i * length / m, -half + (i + 1) * length / m
                tone = ('#eef6f8', '#e0e8ea', '#f7fcfa', '#d9e3e5')[(i * 3 + int(abs(s.x))) % 4]
                panel(b, mat, s, u0, u1, -0.3, 1.0, 0, '#aeb2b2')
                panel(b, mat, s, u0, u1, 1.0, height, 0, tone)
            s.box(b, 'brick', 0, 0.14, 0.34, length, 0.3, 0.34, '#cdbfb8', skip=('back', 'bottom'))
        # The wall's other side, plain: without it the window frames hang in the air seen from behind.
        b.face(mat, [s.at(half, -0.3, -0.05), s.at(-half, -0.3, -0.05), s.at(-half, height, -0.05), s.at(half, height, -0.05)], colour,
               uv=[(0, 0), (length / 2, 0), (length / 2, height / 2), (0, height / 2)])
        if solid is not None:
            solid.face('collision', [s.at(-half, -0.3, 0), s.at(half, -0.3, 0), s.at(half, 5, 0), s.at(-half, 5, 0)])
        s.box(b, 'paving', 0, 0.25, 0.1, length, 0.5, 0.2, '#b9bcc0')
        for f in (1, 2):
            s.box(b, 'wood', 0, f * storey + 0.1, 0.07, length, 0.18, 0.14, TIMBER_DARK)
        if not white and length > 2.2 and detail < 2:
            brick_front(b, s, half, length, height, storey, detail)
        elif length > 2.2 and detail < 2:
            n = max(1, int(length / (2.4 if detail == 0 else 3.6)))
            bay = length / n
            for i in range(n):
                u = -half + (i + 0.5) * bay
                if i % 3 == 1:
                    plank_door(b, s, u, detail)
                else:
                    window(b, s, u, 1.1, 0, min(0.8, bay * 0.35), 0.9, detail if white else max(detail, 1))
                window(b, s, u, storey + 0.85, 0, min(1.05, bay * 0.45), 1.35, detail if white else max(detail, 1))
                window(b, s, u, storey * 2 + 0.85, 0, min(1.05, bay * 0.45), 1.35, detail if white else max(detail, 1))
            if white and detail < 2:  # the long black balcony
                s.box(b, 'wood', 0, storey * 2 + 0.12, 0.5, length - 0.4, 0.14, 0.8, '#241811')
                s.box(b, 'wood', 0, storey * 2 + 1.05, 0.86, length - 0.4, 0.1, 0.1, '#241811')
                u = -half + 0.3
                while detail == 0 and u < half - 0.2:
                    s.box(b, 'wood', u, storey * 2 + 0.62, 0.86, 0.06, 0.85, 0.06, '#241811')
                    u += 0.45
        if detail == 0:
            u = -half + 0.5
            while u < half - 0.3:
                beam(b, 'wood', s.at(u, height - 1.0, 0.06), s.at(u, height - 0.08, 0.85), 0.12, TIMBER)
                u += 1.2
        # the tiled slope, out over the wall and back up to the ridge
        low = [s.at(-half - 0.6, height, 1.0), s.at(half + 0.6, height, 1.0), s.at(max(0, half - 1.2), height + 2.0, -2.0), s.at(-max(0, half - 1.2), height + 2.0, -2.0)]
        b.face('tiles', low, ROOF if white else '#b09088', uv=[(0, 0), (length / 2, 0), (length / 2, 1.8), (0, 1.8)])
        b.face('wood', [s.at(-half - 0.6, height - 0.02, 0), s.at(half + 0.6, height - 0.02, 0), s.at(half + 0.6, height - 0.02, 1.0), s.at(-half - 0.6, height - 0.02, 1.0)], TIMBER_DARK)
        beam(b, 'wood', s.at(-half - 0.6, height - 0.08, 1.0), s.at(half + 0.6, height - 0.08, 1.0), 0.14, TIMBER)
        if white and detail < 2:
            panel(b, 'cloth', s, -half - 0.6, half + 0.6, height - 0.38, height - 0.1, 1.02, RED)
    cap(b, 'concrete', ring, base + height + 0.2, '#8f7a6e')


def platform(b, solid, ring, ground, height, detail):
    for s, length in edges_of(ring, ground):
        panel(b, 'oldbrick', s, -length / 2, length / 2, -0.3, height, 0)
        s.box(b, 'paving', 0, height, 0, length, 0.12, 0.2, '#c3c6ca')
        if solid is not None:
            solid.face('collision', [s.at(-length / 2, -0.3, 0), s.at(length / 2, -0.3, 0), s.at(length / 2, height, 0), s.at(-length / 2, height, 0)])
    cap(b, 'paving', ring, min(ground(x, z) for x, z in ring) + height, '#b4b8bd')


def column(b, solid, spot):
    """Pratap Malla's column: a tall stone shaft with the gilt king on a lotus, on a low platform."""
    spot.box(b, 'oldbrick', 0, 0.2, 0, 3.6, 0.4, 3.6, WHITE, skip=('bottom',))
    spot.box(b, 'paving', 0, 0.45, 0, 2.6, 0.2, 2.6, '#c3c6ca')
    spot.box(b, 'stone', 0, 0.85, 0, 1.5, 0.6, 1.5, STONE)
    lathe(b, 'stone', spot.at(0, 1.1, 0), [(0.46, 0), (0.42, 0.3), (0.36, 7.4), (0.5, 7.55), (0.42, 7.75), (0.85, 8.2), (0.9, 8.35), (0.5, 8.45)], 8, STONE)
    b.blob('gilt', spot.at(0, 9.0, 0), 0.55, GILT, seed=4, squash=0.95)
    b.blob('gilt', spot.at(0, 9.55, 0.05), 0.3, GILT, seed=6, squash=1.1)
    lathe(b, 'gilt', spot.at(0, 9.8, -0.25), [(0.05, 0), (0.6, 0.35), (0.0, 0.55)], 10)
    if solid is not None:
        spot.box(solid, 'collision', 0, 0.6, 0, 2.6, 1.6, 2.6)


def bhairav(b, solid, spot, detail):
    """Kal Bhairav: the great painted relief in its stone frame, under a red-fringed canopy with three
    pinnacles. Simplified from the photos: a dancing six-armed figure, not a copy of the carving."""
    blue = '#4f9fd0'
    spot.box(b, 'stone', 0, 0.3, 0.3, 6.0, 0.6, 3.0, STONE_DARK, skip=('bottom',))
    spot.box(b, 'stone', 0, 3.2, -0.4, 4.6, 5.2, 0.7, '#3c3d44')
    arch(b, 'paint', spot, 0, 3.4, 1.85, 1.95, 0.0, blue)
    panel(b, 'paint', spot, -1.85, 1.85, 0.7, 3.4, 0.0, blue)
    for side in (-1, 1):
        spot.box(b, 'stone', side * 2.05, 2.9, 0.05, 0.42, 4.4, 0.4, '#2c2d33')
    x, up, z = spot.at(0, 0.6, 0.45)
    STATUES['bhairav'] = [round(x, 2), round(up, 2), round(z, 2), round(spot.yaw, 3)]
    spot.box(b, 'wood', 0, 5.95, -0.1, 5.4, 0.3, 1.7, TIMBER_DARK)
    roof(b, spot, 2.9, 1.25, 6.1, 2.2, 0.5, 0.5, detail)
    spot.box(b, 'stone', 0, 6.85, -0.1, 4.6, 0.5, 1.0, '#3c3d44')
    for u in (-1.5, 0, 1.5):
        lathe(b, 'stone', spot.at(u, 7.1, -0.1), [(0.55, 0), (0.6, 0.2), (0.3, 0.6), (0.12, 0.85), (0.18, 1.0), (0.0, 1.5)], 10, '#c9c4b8')
    if detail < 2:
        for side in (-1, 1):
            lion(b, spot, side * 2.45, 0.6, 1.1, 1.0)
    if solid is not None:
        spot.box(solid, 'collision', 0, 2, 0.2, 5.6, 4, 2.6)


def bell(b, solid, spot, detail):
    """The big bell, hung between two stone pillars under its own tiled roof."""
    spot.box(b, 'oldbrick', 0, 0.55, 0, 6.6, 1.1, 4.6, WHITE, skip=('bottom',))
    spot.box(b, 'paving', 0, 1.15, 0, 6.8, 0.14, 4.8, '#c3c6ca')
    for u in (-1.7, 1.7):
        spot.box(b, 'stone', u, 2.7, 0, 0.6, 3.0, 0.6, STONE)
    spot.box(b, 'wood', 0, 4.1, 0, 4.0, 0.3, 0.4, TIMBER_DARK)
    lathe(b, 'gilt', spot.at(0, 1.9, 0), [(0.98, 0), (0.86, 0.18), (0.7, 0.5), (0.6, 1.2), (0.4, 1.6), (0.14, 1.75), (0.1, 2.0)], 14, '#8a6a2e')
    roof(b, spot, 3.4, 2.1, 4.5, 1.8, 0.2, 1.2, detail)
    for u in (-1.2, 0, 1.2):
        pinnacle(b, spot.at(u, 5.65, 0), 0.4)
    if solid is not None:
        spot.box(solid, 'collision', 0, 1.5, 0, 6.6, 3, 4.6)


def octagon(b, solid, centre, radius, base, detail):
    """The eight-sided Krishna temple: a ring of posts round a brick core, three roofs."""
    cx, cz = centre
    ring = lambda r, y: [(cx + r * math.cos(k * math.tau / 8), base + y, cz - r * math.sin(k * math.tau / 8)) for k in range(8)]
    spots = []
    for k in range(8):
        a = (k + 0.5) * math.tau / 8
        nx, nz = math.cos(a), -math.sin(a)
        spots.append((nx, nz, math.atan2(nx, nz)))

    def drum(mat, r, y0, y1, colour):
        low, high = ring(r, y0), ring(r, y1)
        for k in range(8):
            b.face(mat, [low[k], low[(k + 1) % 8], high[(k + 1) % 8], high[k]], colour)

    for k in range(3):
        drum('oldbrick', radius - k * 0.45, k * 0.45, (k + 1) * 0.45, WHITE)
        b.face('paving', ring(radius - k * 0.45, (k + 1) * 0.45), '#c3c6ca')
    y, r = 1.35, radius * 0.62
    for tier in range(3):
        h = 2.8 if tier == 0 else 1.3
        drum('brick', r * (0.72 if tier == 0 else 1), y, y + h, WHITE)
        edge = 2 * r * math.sin(math.pi / 8)
        for nx, nz, yaw in spots:
            s = Spot(cx + nx * r * (0.72 if tier == 0 else 1) * math.cos(math.pi / 8), cz + nz * r * (0.72 if tier == 0 else 1) * math.cos(math.pi / 8), yaw, base)
            window(b, s, 0, y + (0.8 if tier == 0 else 0.25), 0, edge * 0.35, h * 0.55, detail)
        if tier == 0 and detail < 2:
            for p in ring(r, y):
                b.box('wood', (p[0], base + y + h / 2, p[2]), (0.24, h, 0.24), TIMBER)
        y += h
        eave, inner = r + 1.1 - tier * 0.15, r * 0.7 if tier < 2 else 0.12
        rise = 0.75 if tier < 2 else 1.5
        low, high = ring(eave, y), ring(inner, y + rise)
        for k in range(8):
            n = (k + 1) % 8
            b.face('tiles', [low[k], low[n], high[n], high[k]], ROOF, uv=[(0, 0), (1.5, 0), (1.2, 1), (0.3, 1)])
            beam(b, 'wood', (low[k][0], low[k][1] - 0.07, low[k][2]), (low[n][0], low[n][1] - 0.07, low[n][2]), 0.13, TIMBER)
            if detail < 2:
                b.face('cloth', [(low[k][0], low[k][1] - 0.34, low[k][2]), (low[n][0], low[n][1] - 0.34, low[n][2]), (low[n][0], low[n][1] - 0.1, low[n][2]), (low[k][0], low[k][1] - 0.1, low[k][2])], RED)
        b.face('wood', ring(eave, y - 0.02)[::-1], TIMBER_DARK)
        y += rise
        r = inner if tier < 2 else r
    pinnacle(b, (cx, base + y - 0.15, cz), 0.8)
    if solid is not None:
        solid.box('collision', (cx, base + 1.5, cz), (radius * 1.5, 3, radius * 1.5))


def fit(ring, facing):
    """The smallest upright box round an outline: its middle, the heading of the side that looks
    nearest `facing`, and its width and depth."""
    best = None
    for a, c in zip(ring, ring[1:] + ring[:1]):
        if math.dist(a, c) < 1:
            continue
        angle = math.atan2(c[1] - a[1], c[0] - a[0])
        co, si = math.cos(angle), math.sin(angle)
        us = [x * co + z * si for x, z in ring]
        vs = [-x * si + z * co for x, z in ring]
        area = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or area < best[0]:
            mu, mv = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
            best = (area, angle, (mu * co - mv * si, mu * si + mv * co), max(us) - min(us), max(vs) - min(vs))
    _, angle, centre, du, dv = best
    turns = [-angle + k * math.pi / 2 for k in range(4)]
    yaw = max(turns, key=lambda t: math.cos(t - facing))
    # du runs along the outline's edge: is that the front's width or its depth?
    along = abs(math.cos(yaw) * math.cos(angle) - math.sin(yaw) * math.sin(angle)) > 0.5
    return centre, yaw, (du if along else dv), (dv if along else du)


EAST_, SOUTH_, WEST_, NORTH_ = math.pi / 2, 0.0, -math.pi / 2, math.pi
NORTH_EAST = 3 * math.pi / 4

# (map outline, kind, settings). `shrink` draws it smaller where a game lane cuts the real corner.
MONUMENTS = [
    (183562980, 'pagoda', {'face': EAST_, 'tiers': 3, 'steps': 9, 'rise': 0.85, 'run': 0.95, 'shrink': 3}),  # Maju Dega
    (1414600808, 'pagoda', {'face': SOUTH_, 'tiers': 3, 'steps': 8, 'rise': 1.25, 'run': 1.0, 'body': 0.75, 'ground_h': 5.0, 'upper_h': 2.6, 'gilt_top': True}),  # Taleju
    (1414593331, 'pagoda', {'face': EAST_, 'tiers': 3, 'steps': 5, 'rise': 0.7, 'run': 0.6, 'shrink': 3}),  # Trailokya Mohan
    (169429518, 'pagoda', {'face': WEST_, 'tiers': 2, 'steps': 3, 'rise': 0.6, 'run': 0.7, 'shrink': 1}),  # Jagannath
    (169429514, 'pagoda', {'face': WEST_, 'tiers': 3, 'steps': 3, 'rise': 0.6, 'run': 0.5}),  # Gopinath
    (169429525, 'pagoda', {'face': WEST_, 'tiers': 2, 'steps': 3, 'rise': 0.6, 'run': 0.6, 'shrink': 2}),  # Kageshwor
    (111984927, 'pagoda', {'face': EAST_, 'tiers': 3, 'steps': 4, 'rise': 0.6, 'run': 0.6, 'shrink': 4}),  # Narayan
    (183558418, 'pagoda', {'face': EAST_, 'tiers': 3, 'steps': 2, 'rise': 0.45, 'run': 0.8, 'body': 0.8, 'ground_h': 4.2, 'upper_h': 2.4, 'open_hall': True, 'shrink': 2}),  # Kasthamandap
    (185882281, 'house', {'face': SOUTH_, 'floors': 2}),  # Shiva Parvati
    (2688997, 'house', {'face': NORTH_, 'floors': 3, 'centre_window': True, 'shrink': 2}),  # Kumari Ghar
    (196261745, 'bhairav', {'face': NORTH_EAST}),
    (183563646, 'bell', {'face': SOUTH_}),
    (907080047, 'octagon', {}),  # Krishna
    (247501389, 'gaddi', {}),
]
WHITE_WINGS = [1029965548, 1415152800, 907080042, 1374620542, 12339739, 910121098]
BRICK_WINGS = [1117943799, 910121099, 1029965549, 420797415, 906935471, 906985354, 12339740, 12314010]
LOHAN_CHOWK = 12314010
# Low brick platforms: the map gives their height, in metres.
PLATFORMS = {906786371: 1.0, 908861401: 0.5}
# Where the column stands, before the Jagannath temple (from photos; the map does not have it).
COLUMN = (-5697, -1602)


def towers(shapes):
    """The four towers at the corners of Lohan Chowk; the tall Basantapur tower at the south-west."""
    ring = shapes[str(LOHAN_CHOWK)]
    cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    out = []
    for sx, sz, kind in ((-1, 1, 'tower'), (-1, -1, 'turret'), (1, -1, 'turret'), (1, 1, 'turret')):
        p = max(ring, key=lambda q: q[0] * sx + q[1] * sz)
        d = 6.5 if kind == 'tower' else 5.0
        out.append((kind, (p[0] - sx * d, p[1] - sz * d)))
    return out


def footprints(shapes):
    """The ground each monument and wing takes, for leaving out the generated buildings there."""
    out = [shapes[str(i)] for i in [m[0] for m in MONUMENTS] + WHITE_WINGS + BRICK_WINGS + list(PLATFORMS)]
    for kind, (x, z) in towers(shapes):
        h = 7 if kind == 'tower' else 5.5
        out.append([[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]])
    return out


def square(detail, ground, solid, shapes):
    b = Build()
    hard = solid if detail == 0 else None
    for key, kind, s in MONUMENTS:
        ring = [tuple(p) for p in shapes[str(key)]]
        if kind == 'gaddi':
            gaddi_baithak(b, hard, ring, ground, detail)
            continue
        centre, yaw, w, d = fit(ring, s.get('face', 0))
        spot = Spot(centre[0], centre[1], yaw, ground(*centre))
        small = s.get('shrink', 0)
        if kind == 'pagoda':
            pagoda(b, hard, spot, w - small, d - small, detail, **{k: v for k, v in s.items() if k not in ('face', 'shrink')})
        elif kind == 'house':
            house(b, hard, spot, w - 1 - small, d - 1 - small, s['floors'], detail, centre_window=s.get('centre_window', False))
        elif kind == 'bhairav':
            bhairav(b, hard, spot, detail)
        elif kind == 'bell':
            bell(b, hard, spot, detail)
        else:
            octagon(b, hard, centre, min(w, d) / 2 - 0.5, spot.base, detail)
    for key in WHITE_WINGS + BRICK_WINGS:
        wing(b, hard, [tuple(p) for p in shapes[str(key)]], ground, key in WHITE_WINGS, detail)
    for key, height in PLATFORMS.items():
        platform(b, hard, [tuple(p) for p in shapes[str(key)]], ground, height, detail)
    for kind, (x, z) in towers(shapes):
        spot = Spot(x, z, fit([tuple(p) for p in shapes[str(LOHAN_CHOWK)]], 0)[1], ground(x, z))
        (tower if kind == 'tower' else turret)(b, hard, spot, 11.0 if kind == 'tower' else 8.0, detail)
    column(b, hard, Spot(COLUMN[0], COLUMN[1], 0, ground(*COLUMN)))
    return b
