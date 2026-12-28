# The 250 m tile west of New Road Gate: ground, footpaths, buildings, Seto Ganesh temple, trees.
#
# Measured: building outlines and the storeys the map gives (OpenStreetMap), roads and ground (the
# game's own map). ESTIMATED from photos: storeys elsewhere, colours, windows, shop fronts, street
# furniture and the temple's sizes. New Road follows the August 2026 photos in references/new-road:
# cream fronts, dark green windows, strung lights, brick footpaths, black and gilt lamp posts, clay
# planters and no overhead wires. Those photos are from further west; that this end matches them is
# NOT verified. Shop names are invented.
import math
from common import Build, GATE, chance, clearance, inside, seg_distance

CREAM = ['#e8e2d4', '#ddd6c6', '#efeae0', '#d8d0bd']
OTHER = ['#d99a80', '#d8b46a', '#9fbab4', '#d8d4cc', '#b9c4a0', '#c8a08a', '#e6e2d8']
GREEN, GLASS, FASCIA, GILT = '#1f4d38', '#16252b', '#a82a28', '#d9a828'
STOREY, GROUND_STOREY = 2.9, 3.3
# Footprints the landmarks and the temple take over.
TEMPLE = (GATE[0] - 19.5, GATE[1] - 9.5)
TEMPLE_GROUNDS = 206902737


def area_of(p):
    return abs(sum(a[0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * a[1] for i, a in enumerate(p))) / 2


def quad_uv(w, h, s):
    return [(0, 0), (w / s, 0), (w / s, h / s), (0, h / s)]


class Wall:
    """One side of a building: u runs left to right as seen from outside."""

    def __init__(self, a, b, poly, base):
        length = math.dist(a, b)
        nx, nz = (b[1] - a[1]) / length, -(b[0] - a[0]) / length
        mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        if inside((mx + nx * 0.15, mz + nz * 0.15), poly):
            nx, nz = -nx, -nz
        ux, uz = nz, -nx
        self.left = a if (a[0] - mx) * ux + (a[1] - mz) * uz < 0 else b
        self.u, self.n, self.length, self.mid, self.base = (ux, uz), (nx, nz), length, (mx, mz), base
        self.yaw = math.atan2(nx, nz)

    def at(self, u, y, out=0.0):
        return (self.left[0] + self.u[0] * u + self.n[0] * out, self.base + y, self.left[1] + self.u[1] * u + self.n[1] * out)

    def rect(self, b, mat, u0, u1, y0, y1, colour, out=0.0, s=3, shade=None):
        b.face(mat, [self.at(u0, y0, out), self.at(u1, y0, out), self.at(u1, y1, out), self.at(u0, y1, out)], colour, uv=quad_uv(u1 - u0, y1 - y0, s), shade=shade)

    def box(self, b, mat, u, y, out, w, h, d, colour):
        b.box(mat, self.at(u, y, out), (w, h, d), colour, self.yaw, skip=('back',))


def sign(b, w, u, y, width, seed, out=0.14):
    """A board from the game's painted atlas of invented names."""
    k = int(chance(seed, 3) * 40)
    cu, cv = (k % 4) / 4, 1 - (k // 4 + 1) * 0.1
    w.box(b, 'dark', u, y + 0.31, out - 0.07, width + 0.06, 0.68, 0.12, '#2b2622')
    b.face('sign', [w.at(u - width / 2, y, out), w.at(u + width / 2, y, out), w.at(u + width / 2, y + 0.62, out), w.at(u - width / 2, y + 0.62, out)],
           uv=[(cu, cv), (cu + 0.25, cv), (cu + 0.25, cv + 0.1), (cu, cv + 0.1)])


def building(b, solid, poly, floors, new_road, detail, seed, ground, segments, neighbours):
    base = min(ground(x, z) for x, z in poly)
    height = GROUND_STOREY + (floors - 1) * STOREY
    paint = CREAM[int(chance(seed, 1) * 4)] if new_road else OTHER[int(chance(seed, 2) * len(OTHER))]
    # New Road's fronts were freshly painted, clean; the rest weathers.
    mat = 'paint' if new_road else 'plaster' if chance(seed, 4) < 0.7 else 'brick'
    if mat == 'brick':
        paint = '#ffffff'
    top = height + 0.85
    for e, a in enumerate(poly):
        c = poly[(e + 1) % len(poly)]
        if math.dist(a, c) < 0.4:
            continue
        w = Wall(a, c, poly, base)
        L = w.length
        if detail == 2:
            w.rect(b, mat, 0, L, 0, top, paint)
            continue
        w.rect(b, mat, 0, L, 0, 1.3, paint, shade=[0.55, 0.55, 0.9, 0.9])
        w.rect(b, mat, 0, L, 1.3, top, paint)
        if detail == 0:
            for q in ([w.at(0, -0.5), w.at(L, -0.5), w.at(L, height), w.at(0, height)],):
                solid.face('collision', q)
        # A wall against the neighbour is never seen.
        if any(inside((w.mid[0] + w.n[0] * 0.8, w.mid[1] + w.n[1] * 0.8), p) for p in neighbours):
            continue
        front = clearance((w.mid[0] + w.n[0] * 1.5, w.mid[1] + w.n[1] * 1.5), segments)
        street = front < 6
        near = front < 14
        if L < 1.8:
            continue
        bays = max(1, int(L // (2.3 if street else 2.9)))
        bay = L / bays
        # Ledges between the floors; on New Road they carry the strings of lights.
        for f in range(1, floors + 1):
            y = GROUND_STOREY + (f - 1) * STOREY
            if detail == 0 and near:
                b.box('paint', w.at(L / 2, y, 0.07), (L, 0.16, 0.14), '#cfc8b8' if not new_road else '#f1ede4', w.yaw, skip=('back', 'left', 'right'))
                if new_road and street and f in (1, floors):
                    w.box(b, 'string', L / 2, y - 0.11, 0.17, L - 0.1, 0.06, 0.05, '#ffd27a')
        # Upper windows.
        for f in range(1, floors):
            y = GROUND_STOREY + (f - 1) * STOREY + 0.75
            for i in range(bays):
                if not street and chance(seed, e * 31 + i, f) > 0.7:
                    continue
                u = (i + 0.5) * bay
                ww, h = min(bay - 0.75, 1.05 if new_road else 1.3), 1.55 if new_road else 1.3
                if ww < 0.45:
                    continue
                lit = 'lit' if chance(seed, i, f * 7) < 0.3 else 'glass'
                w.rect(b, lit, u - ww / 2, u + ww / 2, y, y + h, GLASS, out=0.05)
                if detail or not near:
                    continue
                frame = GREEN if new_road else ['#4a2c1a', '#2f4858', '#e8e2d2', '#5d2f22'][int(chance(seed, 9) * 4)]
                # The frame is one board behind the glass, with a cross of glazing bars in front.
                w.rect(b, 'paint', u - ww / 2 - 0.09, u + ww / 2 + 0.09, y - 0.09, y + h + 0.09, frame, out=0.03)
                w.rect(b, 'paint', u - 0.03, u + 0.03, y, y + h, frame, out=0.065)
                w.rect(b, 'paint', u - ww / 2, u + ww / 2, y + h * 0.68, y + h * 0.68 + 0.06, frame, out=0.07)
                if street:
                    w.rect(b, 'paint', u - ww / 2 - 0.14, u + ww / 2 + 0.14, y - 0.17, y - 0.07, '#f1ede4' if new_road else '#c4bdb0', out=0.09)
                if street and chance(seed, i + e * 5, f) < 0.14:
                    w.box(b, 'paint', u + 0.1, y - 0.45, 0.19, 0.72, 0.46, 0.34, '#d9d9d2')
                    w.rect(b, 'dark', u - 0.2, u + 0.18, y - 0.6, y - 0.3, '#55585a', out=0.37)
        # Ground floor: shops on the street, plain doors elsewhere.
        for i in range(bays):
            u, q = (i + 0.5) * bay, chance(seed, e, i)
            ww = min(bay - 0.28, 2.6)
            if street and ww > 0.8:
                if q < 0.4:  # shutter down
                    w.rect(b, 'paint', u - ww / 2, u + ww / 2, 0.05, 2.4, GREEN if new_road else '#6e7470', out=0.03)
                    if detail == 0:
                        for k in range(1, 8):
                            w.rect(b, 'paint', u - ww / 2, u + ww / 2, 0.05 + k * 0.29, 0.08 + k * 0.29, '#173a2a' if new_road else '#565b58', out=0.035)
                else:  # open, with goods
                    w.rect(b, 'dark', u - ww / 2, u + ww / 2, 0.05, 2.4, '#241c16', out=0.02, shade=[1, 1, 0.5, 0.5])
                    if detail == 0:
                        for row in range(3):
                            y = 0.45 + row * 0.6
                            w.rect(b, 'paint', u - ww / 2 + 0.1, u + ww / 2 - 0.1, y - 0.04, y, '#5a3d28', out=0.1)
                            for k in range(int(ww // 0.4)):
                                if chance(seed + k, e + row, i) < 0.8:
                                    goods = ['#8e4a42', '#3f627a', '#c8a84a', '#6a4a70', '#4a7052', '#a86f42', '#d9d5cc', '#d4af4f'][int(chance(k, row, seed + i) * 8)]
                                    h = 0.14 + 0.3 * chance(row, k, seed)
                                    g = u - ww / 2 + 0.3 + k * 0.4
                                    w.rect(b, 'paint', g - 0.15, g + 0.15, y + 0.01, y + 0.01 + h, goods, out=0.07 + 0.02 * (k % 2))
                if detail == 0:
                    w.box(b, 'paint', u - bay / 2 + 0.07, 1.35, 0.06, 0.14, 2.7, 0.12, '#d8d2c4')
                if q < 0.93:
                    if new_road and chance(seed, i, 8) < 0.6:
                        # The long red fascias in the night photos, with a board on them.
                        w.box(b, 'paint', u, 2.86, 0.07, bay - 0.04, 0.78, 0.12, FASCIA)
                    sign(b, w, u, 2.55, min(bay - 0.3, 2.3), seed * 7 + e * 13 + i)
            elif chance(seed, i, e + 20) < 0.5 and ww > 0.9:
                w.rect(b, 'wood', u - 0.55, u + 0.55, 0.05, 2.25, '#8a6a52', out=0.02, s=1.6)
        if detail == 0 and street and chance(seed, e, 77) < 0.5:
            # A board sticking out over the footpath.
            u = 0.8 + chance(seed, e) * max(0.1, L - 1.6)
            w.box(b, 'paint', u, 3.75, 0.5, 0.08, 0.62, 0.85, ['#14407c', '#b3262a', '#1d6a45'][int(chance(seed, e, 5) * 3)])
        if detail < 2:
            w.box(b, 'paint', L / 2, top + 0.04, 0.02, L, 0.12, 0.2, '#c9c2b4')
    roof(b, poly, base + top)
    if detail == 0 and area_of(poly) > 30:
        cx, cz = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        if inside((cx, cz), poly):
            if chance(seed, 12) < 0.6:
                b.tube('paint', (cx, base + top + 0.3, cz), 0.6, 0.55, 1.1, 10, '#1d1f23' if chance(seed, 13) < 0.6 else '#e8e6df')
            if chance(seed, 14) < 0.5:
                b.box('plaster', (cx + 1.5, base + top + 1.1, cz + 1), (2, 2.2, 1.7), paint if mat != 'brick' else '#d8d4cc')


def roof(b, poly, y):
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in poly]]):
        p = [poly[i] for i in tri]
        # Anticlockwise seen from above, with z running south.
        if (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) < 0:
            p = [p[0], p[2], p[1]]
        b.face('concrete', [(x, y, z) for x, z in p], '#b9b2a4', uv=[(x / 3.5, z / 3.5) for x, z in p])


def temple(b, solid, detail, ground):
    """Shree Sweta (Seto) Ganesh: a small two-roofed shrine on the corner, inside blue railings."""
    x, z = TEMPLE
    y = ground(x, z)
    box = lambda mat, cx, cy, cz, w, h, d, colour: b.box(mat, (x + cx, y + cy, z + cz), (w, h, d), colour, skip=('bottom',))
    box('concrete', 0, 0.35, 0, 4.6, 0.7, 4.6, '#b8b0a0')
    for k in range(3):  # steps up to the door, which faces the road to the south (assumed)
        box('concrete', 0, 0.11 + k * 0.11, 2.3 + (2 - k) * 0.25, 1.5, 0.22 + k * 0.22, 0.3, '#a8a091')
    box('plaster', 0, 1.95, 0, 2.8, 2.5, 2.8, '#d9cbb0')
    for px in (-1.4, 1.4):
        for pz in (-1.4, 1.4):
            box('paint', px, 1.95, pz, 0.34, 2.5, 0.34, '#2a4f7c')
            box('gilt', px, 3.1, pz, 0.46, 0.16, 0.46, GILT)
    box('gilt', 0, 1.75, 1.43, 1.05, 2.0, 0.08, '#c99a2a')
    if detail == 0:
        for k in range(-3, 4):
            box('paint', k * 0.15, 1.75, 1.48, 0.03, 1.9, 0.02, '#6a4a14')
        for px in (-0.95, 0.95):  # guardian lions
            box('paint', px, 0.95, 2.45, 0.34, 0.5, 0.34, '#8f4a32')
            box('gilt', px, 1.38, 2.45, 0.26, 0.36, 0.42, GILT)

    def pagoda(y0, half, inner, rise):
        low = [(-half, -half), (half, -half), (half, half), (-half, half)]
        high = [(-inner, -inner), (inner, -inner), (inner, inner), (-inner, inner)]
        at = lambda p, h: (x + p[0], y + h, z + p[1])
        for k in range(4):
            a, c, ha, hc = low[k], low[(k + 1) % 4], high[k], high[(k + 1) % 4]
            b.face('gilt', [at(c, y0), at(a, y0), at(ha, y0 + rise), at(hc, y0 + rise)], '#8a6a2c')
        b.face('paint', [at(p, y0 - 0.03) for p in low], '#3a2418')
        for k in range(4):  # the gilt fringe
            a, c = low[k], low[(k + 1) % 4]
            b.face('gilt', [at(c, y0 - 0.24), at(a, y0 - 0.24), at(a, y0 + 0.03), at(c, y0 + 0.03)], GILT)
            b.face('gilt', [at(a, y0 - 0.24), at(c, y0 - 0.24), at(c, y0 + 0.03), at(a, y0 + 0.03)], GILT)

    for side in range(4):  # struts
        a = side * math.pi / 2
        for off in (-1.1, -0.4, 0.4, 1.1):
            px, pz = math.sin(a) * 1.65 + math.cos(a) * off, math.cos(a) * 1.65 - math.sin(a) * off
            b.box('paint', (x + px, y + 3.45, z + pz), (0.14, 0.8, 0.14), '#4a2418', a)
    pagoda(3.75, 2.3, 1.15, 0.75)
    box('plaster', 0, 5.05, 0, 2.0, 1.15, 2.0, '#8e2f24')
    pagoda(5.6, 1.65, 0.35, 0.95)
    b.tube('gilt', (x, y + 6.55, z), 0.3, 0.14, 0.35, 10, GILT)
    b.tube('gilt', (x, y + 6.9, z), 0.18, 0.02, 0.75, 10, GILT)
    # Blue railings round it, with a gap for the steps.
    half = 3.1
    for side in range(4):
        a = side * math.pi / 2
        step = 0.22 if detail == 0 else 0.9
        off = -half
        while off <= half:
            if not (side == 0 and abs(off) < 1.2):
                px, pz = math.sin(a) * half + math.cos(a) * off, math.cos(a) * half - math.sin(a) * off
                b.box('paint', (x + px, y + 0.85, z + pz), (0.05, 1.7, 0.05), '#1f55b0', a)
            off += step
        for seg in ([(-half, -1.2), (1.2, half)] if side == 0 else [(-half, half)]):
            mid, run = (seg[0] + seg[1]) / 2, seg[1] - seg[0]
            px, pz = math.sin(a) * half + math.cos(a) * mid, math.cos(a) * half - math.sin(a) * mid
            for h in (0.35, 1.55):
                b.box('paint', (x + px, y + h, z + pz), (run, 0.08, 0.08), '#c9a23a' if h > 1 else '#1f55b0', a)
            if detail == 0:
                solid.box('collision', (x + px, y + 0.7, z + pz), (run, 1.8, 0.12), '#ffffff', a)


def tree(b, x, z, y, size, seed, detail):
    b.tube('wood', (x, y - 0.3, z), 0.42 * size, 0.24 * size, 6.0 * size, 7, '#8a7a66', cap=False)
    clumps = 26 if detail == 0 else 9 if detail == 1 else 3
    for k in range(clumps):
        r = (1.3 if detail == 0 else 2.2 if detail == 1 else 3.4) * size * (0.7 + 0.6 * chance(seed, k))
        a, d = chance(seed, k, 1) * math.tau, chance(seed, k, 2) ** 0.5 * 3.6 * size
        b.blob('foliage', (x + math.cos(a) * d, y + (6.6 + chance(seed, k, 3) * 4.2) * size, z + math.sin(a) * d), r, ['#40602c', '#4c6e32', '#57773a'][k % 3], seed=seed + k, squash=0.7)


def paving(b, rect, ground):
    """Paved ground over the whole tile, a touch under the road ribbons."""
    x0, z0, x1, z1 = rect
    step = 5
    for i in range(int((x1 - x0) / step)):
        for j in range(int((z1 - z0) / step)):
            q = [(x0 + i * step, z0 + (j + 1) * step), (x0 + (i + 1) * step, z0 + (j + 1) * step), (x0 + (i + 1) * step, z0 + j * step), (x0 + i * step, z0 + j * step)]
            k = 0.85 + 0.15 * chance(i, j)
            b.face('concrete', [(x, ground(x, z) - 0.03, z) for x, z in q], '#5f5a52', uv=[(x / 3.5, -z / 3.5) for x, z in q], shade=[k] * 4)


def new_road_points(segments):
    """The two one-way carriageways of New Road near the gate, west of it, as polylines."""
    out = []
    gx, gz = GATE
    for half, pts in segments:
        run = [p for p in pts if gx - 232 < p[0] < gx + 2 and abs(p[1] - gz) < 34 and abs((p[1] - gz) - (p[0] - gx) * 0.1) < 9]
        if len(run) > 1 and abs(run[-1][0] - run[0][0]) > 30:
            out.append((half, sorted(run)))
    return out


def walk(pts, every, start=0.0):
    """Points and headings along a polyline, evenly spaced."""
    left = start
    for a, c in zip(pts, pts[1:]):
        d = math.dist(a, c)
        t = left
        while t < d:
            yield (a[0] + (c[0] - a[0]) * t / d, a[1] + (c[1] - a[1]) * t / d), ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
            t += every
        left = t - d


def footpaths(b, solid, lines, segments, houses, ground, detail):
    """Brick footpaths outside each carriageway, with kerb, lamps, planters and benches."""
    for half, pts in lines:
        other = [p for h, o in lines if o is not pts for p in o]
        for k, (p, d) in enumerate(walk(pts, 2.0)):
            # The side away from the other carriageway.
            nx, nz = -d[1], d[0]
            near = min(other, key=lambda q: math.dist(p, q), default=None)
            if near and (near[0] - p[0]) * nx + (near[1] - p[1]) * nz > 0:
                nx, nz = -nx, -nz
            at = lambda along, out: (p[0] + d[0] * along + nx * out, p[1] + d[1] * along + nz * out)
            blocked = lambda q: any(inside(q, h) for h in houses)
            width = 0.0
            while width < 4.5 and not blocked(at(1, half + width + 0.5)):
                width += 0.5
            if width < 0.5:
                continue
            q = [at(0, half), at(2.02, half), at(2.02, half + width), at(0, half + width)]
            if nx * d[1] - nz * d[0] < 0:
                q.reverse()
            y = lambda v: (v[0], ground(*v) + 0.006, v[1])
            b.face('brick', [y(v) for v in q], '#a8705c', uv=[(v[0] / 1.6, -v[1] / 1.6) for v in q])
            if clearance(at(1, half + 0.2), segments) < 0.1:
                continue  # a side road crosses here
            yaw = math.atan2(nx, nz)
            x, z = at(1, half + 0.12)
            if detail < 2:
                b.box('concrete', (x, ground(x, z) + 0.04, z), (2.0, 0.1, 0.22), '#8f8a80' if k % 2 else '#d8d2c2', yaw, skip=('bottom',))
            if width < 1.5 or clearance(at(1, half + 0.6), segments) < 0.55:
                continue
            x, z = at(0.4, half + 0.6)
            y0 = ground(x, z)
            if k % 9 == 2 and abs(x - GATE[0]) > 7:  # lamp post
                b.tube('metal', (x, y0, z), 0.11, 0.07, 5.0, 8, '#17181a')
                if detail == 0:
                    b.tube('gilt', (x, y0, z), 0.2, 0.13, 0.75, 8, GILT)
                    b.tube('gilt', (x, y0 + 3.6, z), 0.11, 0.11, 0.16, 8, GILT)
                    b.box('metal', (x - nx * 0.3, y0 + 4.85, z - nz * 0.3), (0.06, 0.06, 0.65), '#17181a', yaw)
                    b.tube('metal', (x - nx * 0.6, y0 + 4.55, z - nz * 0.6), 0.3, 0.07, 0.2, 10, '#2a2b2e')
                b.blob('lamp', (x - nx * 0.6, y0 + 4.38, z - nz * 0.6), 0.19, '#fff0c8', seed=k, squash=1.15)
                solid.box('collision', (x, y0 + 1.5, z), (0.24, 3.0, 0.24))
            elif k % 9 in (4, 7) and detail == 0:  # clay planter with a clipped shrub
                b.tube('paint', (x, y0, z), 0.26, 0.38, 0.55, 12, '#a8522e', cap=False)
                b.tube('paint', (x, y0 + 0.5, z), 0.4, 0.4, 0.07, 12, '#b85e38')
                b.blob('foliage', (x, y0 + 0.95, z), 0.34, '#3f6b2c', seed=k, squash=1.3)
                solid.box('collision', (x, y0 + 0.4, z), (0.6, 0.8, 0.6))
            elif k % 27 == 13 and detail == 0 and width >= 3:  # bench
                x, z = at(1, half + width - 0.6)
                y0 = ground(x, z)
                b.box('metal', (x, y0 + 0.45, z), (1.6, 0.08, 0.45), '#1f3a2c', yaw)
                b.box('metal', (x + nx * 0.22, y0 + 0.78, z + nz * 0.22), (1.6, 0.4, 0.06), '#1f3a2c', yaw)
                for s in (-0.7, 0.7):
                    b.box('metal', (x + d[0] * s, y0 + 0.22, z + d[1] * s), (0.07, 0.45, 0.4), '#17181a', yaw)
                solid.box('collision', (x, y0 + 0.45, z), (1.6, 0.9, 0.5), '#ffffff', yaw)


def tile(rect, osm, world):
    """Returns the three levels of detail and the collision mesh."""
    ground = world.ground
    roads = [(h, pts) for h, pts in world.roads if any(rect[0] - 60 < p[0] < rect[2] + 60 and rect[1] - 60 < p[1] < rect[3] + 60 for p in pts)]
    segments = world.near(rect, 40)
    lines = new_road_points(roads)

    # Buildings belong to the tile their middle is in; roads win where an outline overlaps one.
    houses = []
    gate_box = (GATE[0] - 6, GATE[1] - 5, GATE[0] + 4, GATE[1] + 18)
    for h in osm['buildings']:
        poly = [tuple(p) for p in h['outline']]
        cx, cz = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        if not (rect[0] <= cx < rect[2] and rect[1] <= cz < rect[3]):
            continue
        if h['tags'].get('building') == 'gatehouse' or h['id'] == TEMPLE_GROUNDS or area_of(poly) < 14:
            continue
        if any(gate_box[0] < p[0] < gate_box[2] and gate_box[1] < p[1] < gate_box[3] for p in poly):
            continue
        if any(inside(a, poly) for a, _, _ in segments) or inside(TEMPLE, poly):
            continue
        # Stand walls back from the carriageway, as the generated town does.
        pushed = []
        for x, z in poly:
            for a, c, half in segments:
                d = seg_distance((x, z), a, c)
                if 0.01 < d < half + 0.3:
                    dx, dz = c[0] - a[0], c[1] - a[1]
                    t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1)))
                    sx, sz = a[0] + dx * t, a[1] + dz * t
                    x, z = sx + (x - sx) / d * (half + 0.3), sz + (z - sz) / d * (half + 0.3)
            pushed.append((x, z))
        front = min(seg_distance((x, z), a, c) for x, z in pushed for half, pts in lines for a, c in zip(pts, pts[1:])) if lines else 99
        levels = int(float(h['tags'].get('building:levels', 0) or 0))
        new_road = front < 11
        floors = min(9, levels) if levels else (4 + int(chance(h['id'] % 997, 1) * 2) if new_road else 3 + int(chance(h['id'] % 997, 2) * 3))
        houses.append((pushed, floors, new_road, h['id'] % 9973))

    outlines = [h[0] for h in houses]
    lods, solid = [], Build()
    for detail in (0, 1, 2):
        b = Build()
        spare = solid if detail == 0 else Build()
        paving(b, rect, ground)
        footpaths(b, spare, lines, segments, [h[0] for h in houses] + [[(TEMPLE[0] - 3.3, TEMPLE[1] - 3.3), (TEMPLE[0] + 3.3, TEMPLE[1] - 3.3), (TEMPLE[0] + 3.3, TEMPLE[1] + 3.3), (TEMPLE[0] - 3.3, TEMPLE[1] + 3.3)]], ground, detail)
        for poly, floors, new_road, seed in houses:
            mx, mz = poly[0]
            neighbours = [p for p in outlines if p is not poly and abs(p[0][0] - mx) < 45 and abs(p[0][1] - mz) < 45]
            building(b, spare, poly, floors, new_road, detail, seed, ground, segments, neighbours)
        temple(b, spare, detail, ground)
        # The big fig behind the shrine, and trees the map has.
        trees = [(TEMPLE[0] - 1, TEMPLE[1] - 5.5, 1.15), (GATE[0] + 6, GATE[1] - 9, 0.9), (GATE[0] + 8, GATE[1] + 22, 1.0)]
        trees += [(x, z, 0.7) for x, z in osm['trees'] if rect[0] <= x < rect[2] and rect[1] <= z < rect[3]]
        for k, (x, z, size) in enumerate(trees):
            if clearance((x, z), segments) > 0.8 and not any(inside((x, z), h[0]) for h in houses):
                tree(b, x, z, ground(x, z), size, k + 11, detail)
                if detail == 0:
                    solid.box('collision', (x, ground(x, z) + 1.5, z), (0.8 * size, 3.0, 0.8 * size))
        lods.append(b)
    return lods, solid, len(houses)
