# Kathmandu Durbar Square (Basantapur).
#
# Measured: where each monument stands and the size of its outline (OpenStreetMap), and the ground.
# Some outlines are pulled in a few metres where the game's lanes, wider than the real ones, cut a corner.
# ESTIMATED from the October 2024 photos in references/basantapur-views and references/gaddi-baithak:
# every height, the number of plinth steps and roofs where the photo could not be matched to a map
# outline, which side the door is on, colours and all carving. The nine-storey tower is not named
# in the map data: its spot is a guess. Carvings are simplified, not copies.
import math
from common import Build, chance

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


def lion(b, spot, u, y, v, size=1.0):
    """A seated guardian."""
    grey = '#c9c6bd'
    spot.box(b, 'stone', u, y + 0.15 * size, v, 0.75 * size, 0.3 * size, 1.0 * size, STONE_DARK)
    b.blob('stone', spot.at(u, y + 0.62 * size, v - 0.15 * size), 0.42 * size, grey, seed=int(u * 7), squash=1.0)
    b.blob('stone', spot.at(u, y + 0.95 * size, v + 0.12 * size), 0.34 * size, grey, seed=3, squash=1.25)
    b.blob('stone', spot.at(u, y + 1.38 * size, v + 0.2 * size), 0.27 * size, grey, seed=5, squash=1.0)
    for k in (-0.2, 0.2):
        spot.box(b, 'stone', u + k * size, y + 0.55 * size, v + 0.33 * size, 0.14 * size, 0.55 * size, 0.16 * size, grey)


def window(b, spot, u, y, face, w, h, detail, gilt=False):
    """A carved Newar window: stepped frames, a shaded opening, lattice and long lintels."""
    wood = GILT if gilt else TIMBER
    mat = 'gilt' if gilt else 'wood'
    spot.box(b, 'dark', u, y + h / 2, face + 0.02, w, h, 0.04, SHADOW, skip=('back',))
    if detail == 2:
        return
    for side in (-1, 1):
        spot.box(b, mat, u + side * (w / 2 + 0.06), y + h / 2, face + 0.09, 0.13, h + 0.14, 0.18, wood)
    spot.box(b, mat, u, y + h + 0.11, face + 0.11, w + 0.62, 0.14, 0.22, wood)
    spot.box(b, mat, u, y - 0.09, face + 0.12, w + 0.5, 0.13, 0.24, wood)
    if detail:
        return
    spot.box(b, mat, u, y + h + 0.24, face + 0.08, w + 0.3, 0.1, 0.16, TIMBER_DARK)
    for k in range(1, max(2, int(w / 0.14))):
        x = u - w / 2 + k * w / max(2, int(w / 0.14))
        spot.box(b, 'wood', x, y + h / 2, face + 0.06, 0.03, h, 0.02, TIMBER_DARK, skip=('back', 'top', 'bottom', 'left', 'right'))
    for k in (0.28, 0.56, 0.82):
        spot.box(b, 'wood', u, y + h * k, face + 0.065, w, 0.03, 0.02, TIMBER_DARK, skip=('back', 'top', 'bottom', 'left', 'right'))
    for side in (-1, 1):  # the carved wings beside the frame
        spot.box(b, mat, u + side * (w / 2 + 0.22), y + h * 0.68, face + 0.05, 0.2, h * 0.42, 0.09, TIMBER_DARK)


def door(b, spot, y, face, w, h, detail):
    spot.box(b, 'dark', 0, y + h / 2, face + 0.02, w, h, 0.04, SHADOW, skip=('back',))
    for k in range(3 if detail == 0 else 1):  # frame within frame
        grow, out = 0.07 + k * 0.13, face + 0.14 - k * 0.035
        for side in (-1, 1):
            spot.box(b, 'wood', side * (w / 2 + grow), y + h / 2 + grow / 2, out, 0.11, h + grow, 0.16, TIMBER if k % 2 == 0 else TIMBER_DARK)
        spot.box(b, 'wood', 0, y + h + grow, out, w + grow * 2 + 0.25, 0.11, 0.16, TIMBER if k % 2 == 0 else TIMBER_DARK)
    if detail < 2:  # the gilt torana over it
        r = w * 0.72
        arc = [spot.at(r * math.cos(k * math.pi / 10), y + h + 0.45 + r * 0.62 * math.sin(k * math.pi / 10), face + 0.2) for k in range(11)]
        b.face('gilt', arc, GILT)
        inner = [spot.at(r * 0.6 * math.cos(k * math.pi / 10), y + h + 0.47 + r * 0.38 * math.sin(k * math.pi / 10), face + 0.23) for k in range(11)]
        b.face('wood', inner, TIMBER_DARK)


def roof(b, spot, hw, hd, y, iw, idp, rise, detail, hip=True):
    """One tiled roof from the eave rectangle (hw, hd) up to the inner one (iw, idp)."""
    low = [(-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd)]
    high = [(-iw, idp), (iw, idp), (iw, -idp), (-iw, -idp)]
    at = lambda p, h: spot.at(p[0], h, p[1])
    for k in range(4):
        a, c, ha, hc = low[k], low[(k + 1) % 4], high[k], high[(k + 1) % 4]
        run = math.dist(a, c)
        slope = math.hypot(math.dist(a, ha), rise)
        inset = (run - math.dist(ha, hc)) / 2
        b.face('tiles', [at(a, y), at(c, y), at(hc, y + rise), at(ha, y + rise)], ROOF, uv=[(0, 0), (run / 2, 0), ((run - inset) / 2, slope / 2), (inset / 2, slope / 2)])
        if detail == 0:  # ribs of rounded tiles running down the slope
            n = int(run / 0.6)
            for i in range(1, n):
                t = i / n
                p = at((a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t), y + 0.05)
                q = at((ha[0] + (hc[0] - ha[0]) * t, ha[1] + (hc[1] - ha[1]) * t), y + rise + 0.05)
                beam(b, 'tiles', p, q, 0.1, ROOF, sides=(1, 2, 3))
        if detail < 2 and hip:
            beam(b, 'tiles', at(a, y + 0.1), at(ha, y + rise + 0.1), 0.2, '#b98a78')
            lathe(b, 'gilt', at(a, y + 0.1), [(0.14, 0), (0.06, 0.2), (0.0, 0.45)], 6)
        # fascia board, and the red cloth fringe under it
        beam(b, 'wood', at(a, y - 0.07), at(c, y - 0.07), 0.14, TIMBER)
        if detail < 2:
            out = 1.012
            pa, pc = (a[0] * out, a[1] * out), (c[0] * out, c[1] * out)
            b.face('cloth', [at(pa, y - 0.36), at(pc, y - 0.36), at(pc, y - 0.08), at(pa, y - 0.08)], RED)
            if detail == 0:
                n = int(run / 0.32)
                for i in range(n):
                    t0, t1 = i / n, (i + 1) / n
                    p0 = (pa[0] + (pc[0] - pa[0]) * t0, pa[1] + (pc[1] - pa[1]) * t0)
                    p1 = (pa[0] + (pc[0] - pa[0]) * t1, pa[1] + (pc[1] - pa[1]) * t1)
                    mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
                    b.face('cloth', [at(mid, y - 0.52), at(p1, y - 0.36), at(p0, y - 0.36)], '#d9a32a' if i % 4 == 0 else RED)
    b.face('wood', [at(p, y - 0.02) for p in reversed(low)], TIMBER_DARK)
    b.face('tiles', [at(p, y + rise) for p in high], ROOF)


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
                b.blob('wood', mid, 0.15, TIMBER_DARK, seed=i, squash=1.6)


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
        h = 2.75 if f < 6 else 2.3
        half = w / 2 * (1 if f < 5 else 0.86 if f < 7 else 0.72)
        spot.box(b, 'brick', 0, y + h / 2, 0, half * 2, h, half * 2, WHITE, skip=('bottom', 'top'))
        for side in range(4):
            s = spot.turned(side)
            s.box(b, 'wood', 0, y + 0.08, half + 0.06, half * 2 + 0.2, 0.16, 0.13, TIMBER_DARK)
            if f:
                n = 3 if f < 5 else 2
                for i in range(n):
                    window(b, s, -half + (i + 0.5) * 2 * half / n, y + 0.7, half, min(1.1, half * 0.42), 1.15, detail)
        y += h
        if f in (2, 6, 7, 8):
            struts(b, spot, half, half, y, 1.0, detail)
            last = f == 8
            roof(b, spot, half + 1.2, half + 1.2, y, 0.18 if last else half * 0.75, 0.18 if last else half * 0.75, 2.2 if last else 0.75, detail)
            y += 2.2 if last else 0.3
    pinnacle(b, spot.at(0, y - 0.15, 0), 1.1)
    if solid is not None:
        spot.box(solid, 'collision', 0, 3, 0, w, 6, w)


def gaddi_baithak(b, solid, spot, w, d, detail):
    """The white neo-classical palace of 1908: giant columns, tall arched windows, balustrade."""
    cream, shade, green = '#f4f1e8', '#d8d4c8', '#2e4a3a'
    spot.box(b, 'render', 0, 0.75, 0, w + 0.5, 1.5, d + 0.5, shade, skip=('bottom',))
    spot.box(b, 'render', 0, 7.25, 0, w, 11.5, d, cream, skip=('bottom', 'top'))
    spot.box(b, 'concrete', 0, 13.05, 0, w, 0.1, d, '#b9b6ae', skip=('bottom',))
    if solid is not None:
        spot.box(solid, 'collision', 0, 6, 0, w + 0.4, 12, d + 0.4)
    for side in range(4):
        s = spot.turned(side)
        half, out = (w / 2, d / 2) if side % 2 == 0 else (d / 2, w / 2)
        for y, deep, tall in ((5.0, 0.35, 0.3), (12.7, 0.6, 0.45), (13.2, 0.35, 0.25)):
            s.box(b, 'render', 0, y, out + deep / 2, half * 2 + deep * 2, tall, deep, cream)
        n = max(3, int(half * 2 / 3.6))
        bay = half * 2 / n
        for i in range(n + 1):
            u = -half + i * bay
            if detail < 2:  # a giant column through the two upper floors
                lathe(b, 'render', s.at(u, 5.15, out + 0.42), [(0.34, 0), (0.34, 0.3), (0.27, 0.4), (0.23, 6.6), (0.3, 6.75), (0.38, 6.9), (0.38, 7.35)], 12 if detail == 0 else 6, cream)
                s.box(b, 'render', u, 2.9, out + 0.12, 0.6, 2.8, 0.24, shade)
        for i in range(n):
            u = -half + (i + 0.5) * bay
            for y, h in ((1.8, 2.3), (5.7, 2.7), (9.4, 2.1)):
                s.box(b, 'glass', u, y + h / 2, out + 0.03, 1.25, h, 0.04, '#24343a', skip=('back',))
                if detail == 2:
                    continue
                for x in (-0.72, 0, 0.72):
                    s.box(b, 'paint', u + x, y + h / 2, out + 0.09, 0.14 if x else 0.07, h + 0.1, 0.1, green if not x else cream)
                s.box(b, 'render', u, y - 0.12, out + 0.14, 1.85, 0.18, 0.3, cream)
                arc = [s.at(u + 0.8 * math.cos(k * math.pi / 8), y + h + 0.5 * math.sin(k * math.pi / 8), out + 0.1) for k in range(9)]
                b.face('render', arc, cream)
                inner = [s.at(u + 0.6 * math.cos(k * math.pi / 8), y + h + 0.36 * math.sin(k * math.pi / 8), out + 0.12) for k in range(9)]
                b.face('glass', inner, '#24343a')
        if detail == 0:  # balustrade
            u = -half
            while u <= half:
                lathe(b, 'render', s.at(u, 13.33, out + 0.2), [(0.09, 0), (0.05, 0.12), (0.12, 0.38), (0.05, 0.66), (0.08, 0.75)], 6, cream)
                u += 0.42
            s.box(b, 'render', 0, 14.16, out + 0.2, half * 2 + 0.3, 0.16, 0.3, cream)


def column(b, solid, spot):
    """Pratap Malla's column: a tall stone shaft with the gilt king on a lotus."""
    spot.box(b, 'paving', 0, 0.3, 0, 2.6, 0.6, 2.6, '#c3c6ca')
    spot.box(b, 'stone', 0, 0.85, 0, 1.5, 0.5, 1.5, STONE)
    lathe(b, 'stone', spot.at(0, 1.1, 0), [(0.46, 0), (0.42, 0.3), (0.36, 7.4), (0.5, 7.55), (0.42, 7.75), (0.85, 8.2), (0.9, 8.35), (0.5, 8.45)], 8, STONE)
    b.blob('gilt', spot.at(0, 9.0, 0), 0.55, GILT, seed=4, squash=0.95)
    b.blob('gilt', spot.at(0, 9.55, 0.05), 0.3, GILT, seed=6, squash=1.1)
    lathe(b, 'gilt', spot.at(0, 9.8, -0.25), [(0.05, 0), (0.6, 0.35), (0.0, 0.55)], 10)
    if solid is not None:
        spot.box(solid, 'collision', 0, 1, 0, 2.6, 2, 2.6)


EAST_, SOUTH_, WEST_ = math.pi / 2, 0.0, -math.pi / 2

# name: (map way or relation outline as x0, z0, x1, z1 in local metres, kind, settings)
MONUMENTS = [
    ('Maju Dega', (-5810, -1586, -5786, -1563), 'pagoda', {'tiers': 3, 'steps': 9, 'rise': 0.85, 'run': 0.95, 'yaw': EAST_}),
    ('Taleju', (-5640, -1665, -5608, -1633), 'pagoda', {'tiers': 3, 'steps': 8, 'rise': 1.25, 'run': 1.0, 'body': 0.75, 'ground_h': 5.0, 'upper_h': 2.6, 'gilt_top': True, 'yaw': SOUTH_}),
    ('Trailokya Mohan', (-5792, -1549, -5779, -1537), 'pagoda', {'tiers': 3, 'steps': 5, 'rise': 0.7, 'run': 0.6, 'yaw': EAST_}),
    ('Jagannath', (-5704, -1627, -5687, -1611), 'pagoda', {'tiers': 2, 'steps': 3, 'rise': 0.6, 'run': 0.7, 'yaw': WEST_}),
    ('Gopinath', (-5693, -1641, -5681, -1629), 'pagoda', {'tiers': 3, 'steps': 3, 'rise': 0.6, 'run': 0.5, 'yaw': WEST_}),
    ('Kageshwor', (-5678, -1663, -5666, -1649), 'pagoda', {'tiers': 2, 'steps': 3, 'rise': 0.6, 'run': 0.6, 'yaw': WEST_}),
    ('Narayan', (-5790, -1605, -5778, -1592), 'pagoda', {'tiers': 3, 'steps': 4, 'rise': 0.6, 'run': 0.6, 'yaw': EAST_}),
    ('Shiva Parvati', (-5776, -1601, -5758, -1585), 'house', {'floors': 2, 'd': 8.5, 'yaw': SOUTH_}),
    ('Kasthamandap', (-5850, -1553, -5828, -1529), 'pagoda', {'tiers': 3, 'steps': 2, 'rise': 0.45, 'run': 0.8, 'body': 0.8, 'ground_h': 4.2, 'upper_h': 2.4, 'open_hall': True, 'yaw': EAST_}),
    ('Gaddi Baithak', (-5761, -1576, -5713, -1531), 'gaddi', {'yaw': SOUTH_, 'w': 40, 'd': 18}),
    ('Kumari House', (-5783, -1531, -5759, -1504), 'house', {'floors': 3, 'centre_window': True, 'yaw': WEST_ + math.pi}),
    ('Nine-storey tower', (-5700, -1562, -5686, -1548), 'tower', {'yaw': SOUTH_}),
    ('Hanuman Dhoka', (-5708, -1600, -5675, -1570), 'house', {'floors': 3, 'd': 14, 'yaw': WEST_}),
    ('Pratap Malla column', (-5674, -1620, -5670, -1616), 'column', {'yaw': SOUTH_}),
]


def footprints():
    """The ground each monument takes, for clearing the generated town and the paving round it."""
    out = []
    for _, (x0, z0, x1, z1), kind, s in MONUMENTS:
        if kind == 'gaddi':
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
            x0, x1, z0, z1 = cx - s['w'] / 2, cx + s['w'] / 2, cz - s['d'] / 2, cz + s['d'] / 2
        out.append((x0 - 1, z0 - 1, x1 + 1, z1 + 1))
    return out


def square(detail, ground, solid):
    b = Build()
    for name, (x0, z0, x1, z1), kind, s in MONUMENTS:
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        yaw = s.get('yaw', 0)
        spot = Spot(cx, cz, yaw, ground(cx, cz))
        across, along = (x1 - x0, z1 - z0) if abs(math.cos(yaw)) > 0.5 else (z1 - z0, x1 - x0)
        hard = solid if detail == 0 else None
        if kind == 'pagoda':
            pagoda(b, hard, spot, across - 1, along - 1, detail, **{k: v for k, v in s.items() if k != 'yaw'})
        elif kind == 'house':
            house(b, hard, spot, across - 2, s.get('d', along - 2), s['floors'], detail, centre_window=s.get('centre_window', False))
        elif kind == 'gaddi':
            gaddi_baithak(b, hard, spot, s['w'], s['d'], detail)
        elif kind == 'tower':
            tower(b, hard, spot, across - 3, detail)
        else:
            column(b, hard, spot)
    return b
