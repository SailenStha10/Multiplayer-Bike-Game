# The 250 m tiles from New Road Gate to Basantapur: what lies on the ground and stands on it between
# the buildings. The buildings themselves are drawn by the game's street generator
# (src/world/valley/build.ts), with a New Road style along the line given here.
#
# Measured: New Road's line and the square's outline (OpenStreetMap), and the ground. ESTIMATED from
# photos: widths, street furniture, paving, the Seto Ganesh shrine. New Road follows the August 2026
# photos in references/new-road (brick footpaths, black and gilt lamp posts, clay planters); those
# were taken further west than the gate. The square follows references/basantapur-views (2024).
import math
from common import Build, GATE, chance, clearance, inside, seg_distance
from temples import Spot, beam, door, pinnacle, roof, struts

HALF = 2.8  # the game's half width for each carriageway
TEMPLE = (GATE[0] - 19.5, GATE[1] - 9.5)
TEMPLE_GROUND = (TEMPLE[0] - 3.4, TEMPLE[1] - 3.4, TEMPLE[0] + 3.4, TEMPLE[1] + 3.4)


# ESTIMATED from the 2024 photos: the open ground that is flagged. The map's outline of the square
# takes in only its walkways.
PAVED = [(-5858, -1562), (-5856, -1522), (-5790, -1503), (-5755, -1503), (-5670, -1485), (-5652, -1490), (-5655, -1525), (-5662, -1545), (-5660, -1610),
         (-5655, -1640), (-5648, -1678), (-5672, -1686), (-5700, -1660), (-5725, -1635), (-5755, -1615), (-5790, -1612), (-5800, -1590), (-5820, -1580)]
# Solar street lamps in the square; their places are estimates.
LAMPS = [(-5712, -1612), (-5668, -1600), (-5752, -1590), (-5806, -1556)]
# Twin-armed street lamps and benches on Basantapur, south of Gaddi Baithak (from the user's photos).
TWIN_LAMPS = [(-5741, -1524), (-5712, -1519), (-5684, -1514)]
BENCHES = [(-5731, -1517), (-5724, -1516), (-5704, -1512), (-5697, -1511)]


def brick_ground(x, z):
    """Basantapur itself is laid with red brick, beyond a strip of stone along Gaddi Baithak."""
    return -5752 < x < -5650 and z > min(-1530, -1541 + (x + 5754) * 0.2) + 6


def flagged(p, square):
    return inside(p, square) or inside(p, PAVED)


def square_lamps(b, solid, rect, ground, detail):
    for x, z in TWIN_LAMPS:
        if not in_rect((x, z), rect):
            continue
        y = ground(x, z)
        b.tube('stone', (x, y, z), 0.42, 0.4, 0.16, 8, '#8d8880')
        b.tube('stone', (x, y + 0.16, z), 0.31, 0.27, 0.68, 8, '#b4705a')
        b.tube('stone', (x, y + 0.84, z), 0.35, 0.33, 0.09, 8, '#8d8880')
        b.tube('metal', (x, y + 0.9, z), 0.13, 0.08, 7.6, 10, '#9aa0a6')
        for side in (-1, 1):
            beam(b, 'metal', (x, y + 8.4, z), (x + side * 1.9, y + 9.0, z), 0.09, '#9aa0a6')
            b.blob('lamp', (x + side * 2.05, y + 8.97, z), 0.24, '#fff3d0', seed=3, squash=0.6)
        if detail == 0:
            solid.box('collision', (x, y + 1.5, z), (0.6, 3.0, 0.6))
    for x, z in BENCHES:
        if not in_rect((x, z), rect) or detail == 2:
            continue
        y = ground(x, z)
        for k in range(4):
            b.box('wood', (x, y + 0.45, z - 0.18 + k * 0.12), (1.8, 0.04, 0.095), ('#b07a4a', '#a06c40')[k % 2], 0.5)
        for k in range(3):
            b.box('wood', (x, y + 0.66 + k * 0.13, z + 0.25 + k * 0.025), (1.8, 0.095, 0.035), ('#a87244', '#b58050')[k % 2], 0.5)
        for side in (-0.82, 0, 0.82):
            for leg in (-0.19, 0.2):
                b.box('metal', (x + side, y + 0.215, z + leg), (0.055, 0.43, 0.055), '#26282b', 0.2)
            b.box('metal', (x + side, y + 0.42, z + 0.03), (0.055, 0.04, 0.54), '#26282b', 0.2)
            b.box('metal', (x + side, y + 0.68, z + 0.29), (0.055, 0.56, 0.035), '#26282b', 0.2)
        if detail == 0:
            solid.box('collision', (x, y + 0.45, z), (1.8, 0.9, 0.6))
    for x, z in LAMPS:
        if not in_rect((x, z), rect):
            continue
        y = ground(x, z)
        b.tube('metal', (x, y, z), 0.12, 0.07, 6.2, 10, '#9aa0a6')
        b.box('metal', (x, y + 6.45, z), (1.1, 0.06, 0.6), '#27324a', 0.4)
        b.box('metal', (x + 0.35, y + 5.5, z), (0.7, 0.07, 0.07), '#9aa0a6')
        b.blob('lamp', (x + 0.72, y + 5.42, z), 0.17, '#fff3d0', seed=2, squash=0.7)
        if detail == 0:
            solid.box('collision', (x, y + 1.5, z), (0.26, 3.0, 0.26))


def in_rect(p, r):
    return r[0] <= p[0] < r[2] and r[1] <= p[1] < r[3]


def walk(pts, every):
    """Points and headings along a polyline, evenly spaced."""
    left = 0.0
    for a, c in zip(pts, pts[1:]):
        d = math.dist(a, c)
        t = left
        while t < d:
            yield (a[0] + (c[0] - a[0]) * t / d, a[1] + (c[1] - a[1]) * t / d), ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
            t += every
        left = t - d


def flat(b, mat, corners, y, ground, colour, s=2.0, shade=1.0):
    """A four-cornered patch draped on the ground, turned to face up."""
    a, c, d = corners[0], corners[1], corners[2]
    if (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) < 0:
        corners = corners[::-1]
    b.face(mat, [(x, ground(x, z) + y, z) for x, z in corners], colour, uv=[(x / s, -z / s) for x, z in corners], shade=[shade] * len(corners))


def paving(b, rect, lines, square, ground, detail):
    """Grey flagstones over the square, plain paving beside New Road."""
    x0, z0, x1, z1 = rect
    step = 2.5
    quad = lambda ax, az, w, d: [(ax, az + d), (ax + w, az + d), (ax + w, az), (ax, az)]
    for i in range(int((x1 - x0) / step)):
        for j in range(int((z1 - z0) / step)):
            cx, cz = x0 + (i + 0.5) * step, z0 + (j + 0.5) * step
            q = quad(x0 + i * step, z0 + j * step, step, step)
            if not flagged((cx, cz), square):
                if any(seg_distance((cx, cz), a, c) < 16 for line in lines for a, c in zip(line, line[1:])) or math.dist((cx, cz), GATE) < 28:
                    flat(b, 'concrete', q, -0.03, ground, '#9a958c', 3.5, 0.85 + 0.15 * chance(i, j))
                continue
            # The joints first, then the stones over them.
            flat(b, 'stone', q, 0.045, ground, '#6e7178', 3.0)
    if detail == 2:
        return
    deep = 0.833 if detail == 0 else 2.5
    for j in range(int((z1 - z0) / deep)):
        x = x0 - chance(j, 2)
        k = 0
        while x < x1:
            w = (1.0 + 0.8 * chance(j, k)) * (1 if detail == 0 else 2.5)
            za = z0 + j * deep
            if x >= x0 and flagged((x + w / 2, za + deep / 2), square):
                tone = ['#b4b8c0', '#a3a9b4', '#c2c2c0', '#999ea8', '#b3aca6'][int(chance(j, k, 5) * 5)]
                if brick_ground(x + w / 2, za + deep / 2):
                    flat(b, 'paving', quad(x, za, w, deep), 0.059, ground, '#ad8f86', 1.6, 0.9 + 0.1 * chance(k // 3, j // 3))
                else:
                    flat(b, 'stone', quad(x + 0.012, za + 0.012, w - 0.024, deep - 0.024), 0.058, ground, tone, 2.2, 0.9 + 0.1 * chance(k, j))
            x += w
            k += 1


def edges(p, nx, nz, roads):
    """How far the tarmac reaches to each side of a point on New Road, over both carriageways.
    None where a side road runs off."""
    out = []
    for side in (1, -1):
        o = HALF
        while o < 10 and clearance((p[0] + nx * side * o, p[1] + nz * side * o), roads) < 0.15:
            o += 0.4
        out.append(o if o < 10 else None)
    return out


def road(b, rect, lines, roads, square, ground, detail):
    """Dark, slightly shining asphalt over New Road, worn and marked."""
    for line in lines:
        for k, (p, d) in enumerate(walk(line, 2.0)):
            if not in_rect(p, rect) or flagged(p, square):
                continue
            nx, nz = -d[1], d[0]
            at = lambda along, out: (p[0] + d[0] * along + nx * out, p[1] + d[1] * along + nz * out)
            left, right = edges(at(1, 0), nx, nz, roads)
            left, right = left or HALF, right or HALF
            for u0, u1 in ((-right, 0), (0, left)):
                flat(b, 'road', [at(0, u0), at(2.02, u0), at(2.02, u1), at(0, u1)], 0.055, ground, '#77736f', 4, 0.86 + 0.14 * chance(k, 3))
            if detail == 0 and k % 3 == 0:
                middle = (left - right) / 2
                flat(b, 'paint', [at(0, middle - 0.07), at(2.2, middle - 0.07), at(2.2, middle + 0.07), at(0, middle + 0.07)], 0.064, ground, '#c9c6bc')


def footpaths(b, solid, rect, lines, roads, square, ground, detail, out_lists):
    """Brick footpaths outside the tarmac on both sides, with kerb, lamps, planters and bikes."""
    for n, line in enumerate(lines):
        for k, (p, d) in enumerate(walk(line, 2.0)):
            if not in_rect(p, rect) or flagged(p, square):
                continue
            nx, nz = -d[1], d[0]
            for side, edge in zip((1, -1), edges((p[0] + d[0], p[1] + d[1]), nx, nz, roads)):
                if edge is None:
                    continue
                ox, oz = nx * side, nz * side
                at = lambda along, out: (p[0] + d[0] * along + ox * out, p[1] + d[1] * along + oz * out)
                if math.dist(at(1, edge + 1), GATE) < 9:
                    continue  # the gate stands here
                flat(b, 'paving', [at(0, edge), at(2.02, edge), at(2.02, edge + 2.8), at(0, edge + 2.8)], 0.062, ground, '#e09a80', 1.1, 0.85 + 0.15 * chance(k, n + side))
                yaw = math.atan2(ox, oz)
                x, z = at(1, edge + 0.12)
                if detail < 2:
                    b.box('concrete', (x, ground(x, z) + 0.08, z), (2.0, 0.14, 0.22), '#3c3a37' if k % 2 else '#e2dccb', yaw, skip=('bottom',))
                x, z = at(0.4, edge + 0.55)
                y0 = ground(x, z)
                i = k + (4 if side < 0 else 0)
                if i % 8 == 2:  # lamp post
                    b.tube('metal', (x, y0, z), 0.11, 0.07, 5.0, 10, '#17181a')
                    if detail == 0:
                        b.tube('gilt', (x, y0, z), 0.2, 0.13, 0.75, 10, '#d9a828')
                        b.tube('gilt', (x, y0 + 3.6, z), 0.11, 0.11, 0.16, 10, '#d9a828')
                        b.box('metal', (x - ox * 0.3, y0 + 4.85, z - oz * 0.3), (0.06, 0.06, 0.65), '#17181a', yaw)
                        b.tube('metal', (x - ox * 0.6, y0 + 4.55, z - oz * 0.6), 0.3, 0.07, 0.2, 12, '#2a2b2e')
                    b.blob('lamp', (x - ox * 0.6, y0 + 4.38, z - oz * 0.6), 0.2, '#fff0c8', seed=k, squash=1.15)
                    solid.box('collision', (x, y0 + 1.5, z), (0.24, 3.0, 0.24))
                elif i % 8 in (4, 6) and detail == 0:  # clay planter with a clipped shrub
                    b.tube('paint', (x, y0, z), 0.24, 0.38, 0.55, 16, '#a8522e', cap=False)
                    b.tube('paint', (x, y0 + 0.5, z), 0.41, 0.41, 0.08, 16, '#b85e38')
                    out_lists['shrubs'].append([round(x, 2), round(z, 2), 0.75])
                    solid.box('collision', (x, y0 + 0.4, z), (0.6, 0.8, 0.6))
                elif i % 8 == 0 and chance(k, side, 4) < 0.6:  # motorbikes left at the kerb
                    for j in range(2):
                        px, pz = at(0.2 + j * 0.75, edge + 0.8)
                        out_lists['bikes'].append([round(px, 2), round(pz, 2), round(yaw + 2.8, 2)])
                        solid.box('collision', (px, ground(px, pz) + 0.5, pz), (0.5, 1.0, 1.7), '#ffffff', yaw + 2.8)


def shrine(b, solid, ground, detail):
    """Shree Sweta (Seto) Ganesh: a small two-roofed shrine inside blue railings. All sizes estimated."""
    x, z = TEMPLE
    spot = Spot(x, z, 0.0, ground(x, z))  # the door to the road, south (assumed)
    for k in range(3):
        spot.box(b, 'paving', 0, 0.12 + k * 0.24, 0, 4.6 - k * 0.3, 0.24, 4.6 - k * 0.3, '#c9c4b8', skip=('bottom',))
    spot.box(b, 'render', 0, 1.97, 0, 2.7, 2.5, 2.7, '#efe2c8', skip=('bottom', 'top'))
    for side in range(4):
        s = spot.turned(side)
        for u in (-1.33, 1.33):
            s.box(b, 'paint', u, 1.97, 1.36, 0.34, 2.5, 0.16, '#24508a')
            s.box(b, 'gilt', u, 3.14, 1.38, 0.48, 0.2, 0.22, '#e8b53a')
            if detail == 0:
                for j in range(6):
                    s.box(b, 'gilt', u, 1.0 + j * 0.34, 1.45, 0.14, 0.18, 0.04, '#e8b53a')
        s.box(b, 'gilt', 0, 3.25, 1.4, 2.9, 0.16, 0.16, '#e8b53a')
    door(b, spot, 0.72, 1.35, 0.8, 1.55, detail)
    spot.box(b, 'gilt', 0, 1.49, 1.41, 0.74, 1.5, 0.05, '#c9961f')
    if detail == 0:
        for k in range(-3, 4):
            spot.box(b, 'wood', k * 0.11, 1.49, 1.45, 0.025, 1.45, 0.02, '#7a5a20')
        for u in (-0.9, 0.9):
            spot.box(b, 'stone', u, 0.9, 2.1, 0.36, 0.36, 0.36, '#8f4a32')
            b.blob('gilt', spot.at(u, 1.32, 2.1), 0.22, '#e8b53a', seed=2, squash=1.3)
            b.blob('gilt', spot.at(u, 1.62, 2.14), 0.15, '#e8b53a', seed=3)
    struts(b, spot, 1.35, 1.35, 3.75, 0.95, detail)
    roof(b, spot, 2.35, 2.35, 3.75, 1.05, 1.05, 0.72, detail)
    spot.box(b, 'brick', 0, 5.02, 0, 1.9, 1.15, 1.9, '#ffffff', skip=('bottom',))
    struts(b, spot, 0.95, 0.95, 5.6, 0.7, detail)
    roof(b, spot, 1.7, 1.7, 5.6, 0.18, 0.18, 1.0, detail)
    if detail < 2:
        for side in range(4):  # the gilt fringes
            s = spot.turned(side)
            s.box(b, 'gilt', 0, 3.6, 2.37, 4.7, 0.2, 0.04, '#e8b53a')
            s.box(b, 'gilt', 0, 5.45, 1.72, 3.4, 0.18, 0.04, '#e8b53a')
    pinnacle(b, spot.at(0, 6.55, 0), 0.6)
    half = 3.1
    for side in range(4):
        s = spot.turned(side)
        step = 0.17 if detail == 0 else 0.7
        u = -half
        while u <= half:
            if not (side == 0 and abs(u) < 1.0):
                s.box(b, 'metal', u, 0.85, half, 0.045, 1.7, 0.045, '#1f55b0')
                if detail == 0:
                    s.box(b, 'gilt', u, 1.75, half, 0.08, 0.1, 0.08, '#e8b53a')
            u += step
        for a, c in ([(-half, -1.0), (1.0, half)] if side == 0 else [(-half, half)]):
            for h in (0.3, 1.55):
                beam(b, 'metal', s.at(a, h, half), s.at(c, h, half), 0.07, '#1f55b0')
            if detail == 0:
                s.box(solid, 'collision', (a + c) / 2, 0.7, half, c - a, 1.8, 0.12)


def tile(rect, data, world):
    """The three levels of detail, the collision mesh, and what the game places itself."""
    ground = world.ground
    roads = world.near(rect, 60)
    lines = [[tuple(p) for p in line] for line in data['newRoad']]
    square = [tuple(p) for p in data['square']]
    lists = {'trees': [], 'shrubs': [], 'bikes': []}
    lods, solid = [], Build()
    for detail in (0, 1, 2):
        b = Build()
        spare_solid = solid if detail == 0 else Build()
        spare_lists = lists if detail == 0 else {k: [] for k in lists}
        paving(b, rect, lines, square, ground, detail)
        road(b, rect, lines, roads, square, ground, detail)
        footpaths(b, spare_solid, rect, lines, roads, square, ground, detail, spare_lists)
        square_lamps(b, spare_solid, rect, ground, detail)
        if in_rect(TEMPLE, rect):
            shrine(b, spare_solid, ground, detail)
        lods.append(b)
    big = [[TEMPLE[0] - 1, TEMPLE[1] - 5.6, 1.6]] if in_rect(TEMPLE, rect) else []
    lists['trees'] += big + [[x, z, 1.2] for x, z in data['trees'] if in_rect((x, z), rect) and clearance((x, z), roads) > 0.8]
    for x, z, s in lists['trees']:
        solid.box('collision', (x, ground(x, z) + 1.5, z), (0.45 * s, 3.0, 0.45 * s))
    return lods, solid, lists
