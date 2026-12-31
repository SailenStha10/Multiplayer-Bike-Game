# Swayambhunath (स्वयम्भूनाथ), the stupa on its hill, the shrines and houses round it, and the eastern stairway.
#
# Measured (OpenStreetMap, cut by scripts/make-swayambhu.py and extract-osm.py): where every named shrine, monastery
# and house stands, its outline and angle; the heights of the stupa's parts (dome 12 m, cube to 16, rings from 18 to
# 26, parasol to 28, tip 33), of the two white towers (17 m, 20 with the gilt) and of a few shrines; the ten gilt
# shrines let into the dome; the lines of the stairways and of the curved parapet; the foot gate and the wheel house.
# The hill is the valley's surveyed ground, levelled at the top (src/shared/pads.json).
# Shapes and colours follow the user's picture and dated photos (CREDITS.md).
# ESTIMATED: the height of every house and monastery; the stupa is turned 13 degrees, as its shrines, the stairs and
# the Harati temple are (its cube is drawn at 21 on the map); the width of the stairs (4.8 m, from photos; the map
# says 2); where each votive chaitya, beast, stall and flag pole stands; the chortens and three Buddhas inside the
# foot gate; the ticket booth, 4 m off its mapped spot, which is on the stairs.
import json
import math
import temples
from common import Build, DATA, chance, clearance, inside, linear, seg_distance
from temples import LIONS, SHADOW, TIMBER, TIMBER_DARK, Spot, beam, door, edges_of, fit, lathe, lattice, lion, window
from bhaktapur import block, elephant, finial, gather, limb, moved, sides, wares

STUPA, TOWERS, PRECINCT, HILL = 201223707, (115376623, 255752871), 115379177, 256548640
STAIRS = (24707651, 1437106374, 135461252)
TURN = -math.radians(13)
TOP = 78.8  # the levelled hilltop
LIME, CREAM, GREY = '#f6f1e6', '#e9e0cb', '#c9c2b4'
STONE, OLD_STONE = '#c4bdb0', '#a8a195'  # Pashupati's walls are of these too
DARK_STONE, BLACK_STONE = '#9c958a', '#77716a'
GILT, DEEP, BRONZE = '#dca63a', '#a87a24', '#7d5a24'
RED, MAROON, REDWASH, YELLOW, SAFFRON, GREEN, BLUE = '#b8242a', '#6e1f1c', '#922a20', '#e3bb4a', '#ff8d0c', '#1f7a4a', '#2456a6'
FLAGS = [BLUE, '#efece4', RED, GREEN, '#ecc728']
STEEL = '#c3c7cb'

# Ground kept from the generated town and wood, all of it inside the mapped hill and clear of its roads.
WOOD = [(-7455, -2700), (-7440, -2790), (-7432, -2865), (-7390, -2885), (-7146, -2885), (-7124, -2850), (-7106, -2790), (-7088, -2728), (-7081, -2704), (-7088, -2684), (-7104, -2662),
        (-7160, -2645), (-7300, -2622), (-7400, -2640), (-7455, -2665)]


def outlines():
    return json.load(open(f'{DATA}/swayambhu.json', encoding='utf8'))


# ---- lines and levels ------------------------------------------------------------------------------

def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def along(line, every):
    """Points down a line, with the direction there."""
    out, carried = [], 0.0
    for a, c in zip(line, line[1:]):
        length = math.dist(a, c)
        if length < 0.01:
            continue
        u = ((c[0] - a[0]) / length, (c[1] - a[1]) / length)
        d = carried
        while d < length:
            out.append(((a[0] + u[0] * d, a[1] + u[1] * d), u))
            d += every
        carried = d - length
    return out


def band(line, half):
    """The outline of a strip either side of a line."""
    pts = along(line, 6.0) + [(tuple(line[-1]), along(line, 6.0)[-1][1])]
    left = [(p[0] - u[1] * half, p[1] + u[0] * half) for p, u in pts]
    right = [(p[0] + u[1] * half, p[1] - u[0] * half) for p, u in pts]
    return left + right[::-1]


def cut(ring, x, z, size):
    """The part of an outline that falls inside one square."""
    pts = list(ring)
    for axis, limit, sign in ((0, x, 1), (0, x + size, -1), (1, z, 1), (1, z + size, -1)):
        out = []
        for p, q in zip(pts, pts[1:] + pts[:1]):
            a, c = (p[axis] - limit) * sign, (q[axis] - limit) * sign
            if a >= 0:
                out.append(p)
            if (a >= 0) != (c >= 0):
                t = a / (a - c)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        pts = out
        if not pts:
            break
    return pts


def stairways(data):
    """The three flights; the northern one ends where the lane between the houses begins."""
    lines = [[tuple(p) for p in data['grounds'][str(k)]] for k in STAIRS]
    # It leaves the main stairs at their edge: one laid over the other would trip a walker.
    (x0, z0), (x1, z1) = lines[1][:2]
    t = 3.0 / math.dist((x0, z0), (x1, z1))
    lines[1] = [(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)] + lines[1][1:-2]
    return lines


def ledge(shapes):
    """The hilltop's south-east corner, held up by the curved retaining wall."""
    return [tuple(p) for p in shapes['parapet']] + [(-7318.6, -2746.0), (-7340.0, -2746.0), (-7372.0, -2738.0)]


def wall_piece(b, solid, ground, a, c, thick, high, colour):
    """A length of wall that leans with the slope, with its coping."""
    length = math.dist(a, c)
    nx, nz = -(c[1] - a[1]) / length * thick / 2, (c[0] - a[0]) / length * thick / 2
    # Stands on whichever side of it is higher, so the hill never swallows it.
    ya, yc = (max(ground(p[0] + nx, p[1] + nz), ground(p[0] - nx, p[1] - nz)) for p in (a, c))
    def at(p, y, s):
        return (p[0] + nx * s, y, p[1] + nz * s)
    for s in (-1, 1):
        face = [at(a, ya - 0.5, s), at(c, yc - 0.5, s), at(c, yc + high, s), at(a, ya + high, s)]
        uv = [(0, -0.5 / 1.6), (length / 1.6, -0.5 / 1.6), (length / 1.6, high / 1.6), (0, high / 1.6)]
        b.face('stone', face if s > 0 else face[::-1], colour, uv=uv if s > 0 else uv[::-1])
    b.face('stone', [at(a, ya + high, 1), at(c, yc + high, 1), at(c, yc + high, -1), at(a, ya + high, -1)], '#cfc8ba')
    for p, y, flip in ((a, ya, False), (c, yc, True)):
        end = [at(p, y - 0.5, -1), at(p, y - 0.5, 1), at(p, y + high, 1), at(p, y + high, -1)]
        b.face('stone', end[::-1] if flip else end, colour)
    solid.box('collision', ((a[0] + c[0]) / 2, (ya + yc) / 2 + high / 2 - 0.2, (a[1] + c[1]) / 2), (thick, high + 0.4, length), yaw=math.atan2(c[0] - a[0], c[1] - a[1]))


# ---- small helpers ----------------------------------------------------------------------------------

def tinted(b, mat, pts, colours):
    """A face with a colour of its own at each corner, already in linear light."""
    b.face(mat, pts)
    b.parts[mat]['c'][-len(pts):] = [(*c, 1) for c in colours]


def mix(a, c, t):
    return tuple(p + (q - p) * t for p, q in zip(a, c))


def slope(b, mat, s, low, y0, high, y1, colour, under=None):
    """Four slopes from one rectangle up (or out) to another."""
    for side in range(4):
        q = s.turned(side)
        a, d = low if side % 2 == 0 else low[::-1]
        c, e = high if side % 2 == 0 else high[::-1]
        b.face(mat, [q.at(-a, y0, d), q.at(a, y0, d), q.at(c, y1, e), q.at(-c, y1, e)], colour)
    if under:
        w, d = low
        b.face(under[0], [s.at(-w, y0 - 0.01, -d), s.at(w, y0 - 0.01, -d), s.at(w, y0 - 0.01, d), s.at(-w, y0 - 0.01, d)], under[1])


def tray(b, mat, s, w, d, y, colour):
    b.face(mat, [s.at(-w, y, d), s.at(w, y, d), s.at(w, y, -d), s.at(-w, y, -d)], colour)


def plate(b, mat, s, pts, v, colour, back=False, lean=0.0):
    """A flat shape standing on a front; `lean` draws its head back."""
    face = [s.at(u, y, v - (y - pts[0][1]) * lean) for u, y in pts]
    b.face(mat, face, colour)
    if back:
        b.face(mat, face[::-1], colour)


def disc_(b, mat, s, u, y, v, r, colour, n=8, tall=1.0):
    b.face(mat, [s.at(u + r * math.cos(k * math.tau / n), y + r * tall * math.sin(k * math.tau / n), v) for k in range(n)], colour)


def sheet_roof(b, s, hw, hd, y, iw, idp, rise, colour, detail, mat='gilt', under='#5a3a22', horns=True, fringe=None):
    """A roof of beaten sheets with raised seams, its corners turned up."""
    slope(b, mat, s, (hw, hd), y, (iw, idp), y + rise, colour, ('wood', under))
    tray(b, mat, s, iw, idp, y + rise, colour)
    for side, q, half, out in sides(s, hw, hd):
        inner, back = (iw, idp) if side % 2 == 0 else (idp, iw)
        q.box(b, mat, 0, y - 0.07, out - 0.03, half * 2, 0.16, 0.1, colour, skip=('back',))
        if detail == 0:
            n = max(3, int(half * 2 / 0.95))
            for i in range(1, n):
                t = -1 + 2 * i / n
                beam(b, mat, q.at(t * half, y + 0.03, out), q.at(t * inner, y + rise + 0.03, back), 0.08, colour, sides=(1, 2, 3))
        if detail < 2:
            beam(b, mat, q.at(-half, y + 0.05, out), q.at(-inner, y + rise + 0.05, back), 0.15, colour, sides=(1, 2, 3))
            if horns:
                limb(b, mat, q.at(-half + 0.1, y, out - 0.1), q.at(-half - 0.28, y + 0.12, out + 0.28), 0.11, 0.08, colour, 5)
                limb(b, mat, q.at(-half - 0.28, y + 0.12, out + 0.28), q.at(-half - 0.42, y + 0.5, out + 0.42), 0.08, 0.02, colour, 5)
            if fringe:
                n = max(4, int(half * 2 / 0.42)) if detail == 0 else 4
                for i in range(n):
                    u0, u1 = -half + i * 2 * half / n, -half + (i + 1) * 2 * half / n
                    plate(b, 'cloth', q, [(u0, y - 0.14), ((u0 + u1) / 2, y - 0.5), (u1, y - 0.14)], out + 0.05, fringe[i % len(fringe)])


def bud(b, at, k):
    """A small gilt knob, where a whole finial would be wasted."""
    lathe(b, 'gilt', at, [(0.46 * k, 0), (0.5 * k, 0.4 * k), (0.2 * k, 0.8 * k), (0.02, 1.7 * k)], 5, GILT)


def ball(b, mat, centre, size, colour, yaw=0.0, detail=0, lean=0.0):
    """Bhaktapur's rounded lump with fewer faces: `soften` makes these look round."""
    around, up = ((10, 6) if max(size) > 0.42 else (7, 4), (6, 3), (4, 2))[detail]
    c, s, cl, sl = math.cos(yaw), math.sin(yaw), math.cos(lean), math.sin(lean)
    def at(i, j):
        a, t = i * math.tau / around, -math.pi / 2 + j * math.pi / up
        x, y, z = size[0] * math.cos(t) * math.sin(a), size[1] * math.sin(t), size[2] * math.cos(t) * math.cos(a)
        y, z = y * cl - z * sl, y * sl + z * cl
        return (centre[0] + x * c + z * s, centre[1] + y, centre[2] - x * s + z * c)
    for j in range(up):
        for i in range(around):
            q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
            b.face(mat, [q[0], q[2], q[3]] if j == 0 else q[:3] if j == up - 1 else q, colour)


def buddha(b, s, u, y, v, k, detail, robe='#b3232b', skin='#e0ae3c', mat='paint'):
    """A seated Buddha touching the earth with his right hand."""
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    size = lambda *q: tuple(p * k for p in q)
    fine = max(0, detail)
    ball(b, mat, at(0, 0.24, 0.12), size(0.98, 0.25, 0.5), robe, s.yaw, fine)
    ball(b, mat, at(0, 0.85, -0.1), size(0.46, 0.62, 0.32), robe, s.yaw, fine)
    ball(b, mat, at(0, 1.72, -0.04), size(0.25, 0.31, 0.26), skin, s.yaw, fine)
    if detail == 2:
        return
    ball(b, mat, at(0, 1.88, -0.07), size(0.28, 0.24, 0.27), '#23345f', s.yaw, 1)
    ball(b, mat, at(0, 2.12, -0.06), size(0.12, 0.13, 0.12), '#23345f', s.yaw, 1)
    ball(b, 'gilt', at(0, 2.27, -0.06), size(0.05, 0.08, 0.05), GILT, s.yaw, 2)
    limb(b, mat, at(0, 1.3, -0.08), at(0, 1.55, -0.05), 0.15 * k, 0.12 * k, skin)
    ball(b, mat, at(-0.24, 1.12, 0.02), size(0.26, 0.28, 0.25), skin, s.yaw, 1)  # the bare shoulder
    for a, colour in ((-1, skin), (1, robe)):
        elbow = at(a * 0.62, 0.72, 0.02)
        limb(b, mat, at(a * 0.42, 1.26, -0.08), elbow, 0.16 * k, 0.13 * k, colour)
        limb(b, mat, elbow, at(-0.6, 0.24, 0.6) if a < 0 else at(0.02, 0.48, 0.5), 0.12 * k, 0.09 * k, skin if a < 0 else robe)
        ball(b, mat, at(a * 0.27, 1.62, -0.04), size(0.04, 0.12, 0.05), skin, s.yaw, 2)
    if detail == 0:
        for a in (-0.1, 0.1):
            b.face(mat, [at(a - 0.07, 1.74, 0.215), at(a + 0.07, 1.74, 0.215), at(a, 1.78, 0.222)], '#2a2018')
        b.face(mat, [at(-0.07, 1.57, 0.2), at(0.07, 1.57, 0.2), at(0, 1.6, 0.225)], '#9c2f2a')


def monkey(b, x, y, z, yaw, k=1.0, detail=0):
    """A macaque sitting on a ledge."""
    s = Spot(x, z, yaw, y)
    fur, face = '#8a6a48', '#c58a76'
    at = lambda a, h, c: s.at(a * k, h * k, c * k)
    ball(b, 'paint', at(0, 0.2, -0.05), (0.15 * k, 0.21 * k, 0.17 * k), fur, yaw, 1)
    ball(b, 'paint', at(0, 0.48, 0.06), (0.1 * k, 0.11 * k, 0.11 * k), fur, yaw, 1)
    ball(b, 'paint', at(0, 0.46, 0.14), (0.06 * k, 0.07 * k, 0.05 * k), face, yaw, 2)
    for a in (-1, 1):
        limb(b, 'paint', at(a * 0.1, 0.36, 0.02), at(a * 0.08, 0.02, 0.2), 0.04 * k, 0.03 * k, fur, 4)
    limb(b, 'paint', at(0, 0.08, -0.18), at(0.12, 0.02, -0.46), 0.03 * k, 0.015 * k, fur, 4)


def garland(b, p, q, sag, detail, every=0.75, size=0.44, seed=0):
    """Prayer flags on a sagging line, each a little blown about."""
    n = max(2, int(math.dist(p, q) / (every if detail == 0 else every * 3)))
    on = lambda t: tuple(p[i] + (q[i] - p[i]) * t - (sag * 4 * t * (1 - t) if i == 1 else 0) for i in range(3))
    d = math.dist((p[0], p[2]), (q[0], q[2])) or 1
    side = (-(q[2] - p[2]) / d, (q[0] - p[0]) / d)
    for i in range(n):
        a, c = on((i + 0.08) / n), on((i + 0.84) / n)
        blow = (chance(i, seed) - 0.35) * size * 0.9
        drop = size * (0.85 + 0.3 * chance(seed, i))
        low = lambda r: (r[0] + side[0] * blow, r[1] - drop, r[2] + side[1] * blow)
        b.face('cloth', [low(a), low(c), c, a], FLAGS[(i + seed) % 5])


# ---- the stupa --------------------------------------------------------------------------------------

DOME_R, FOOT, CROWN = 12.7, 2.0, 12.0


def on_dome(t):
    """Radius and height on the dome, from its foot (0) to its crown (1)."""
    a = t * math.pi / 2 * 0.93
    return DOME_R * math.cos(a) ** 0.72, FOOT + (CROWN - FOOT) * math.sin(a) / math.sin(math.pi / 2 * 0.93)


def dome(b, cx, cz, y, detail):
    """Whitewash, streaked by the rain, under the saffron water thrown from above in a ring of petals."""
    count, rows = [(120, 20), (60, 11), (24, 5)][detail]
    white, stain, gold, amber = linear('#f8f4ea'), linear('#bdb6a6'), linear('#f6ab22'), linear('#f7d67c')
    petals = 20
    def paint(i, t):
        a = i / count
        streak = chance(int(a * 160) % 160, 5) * chance(int(a * 53), 9)
        c = mix(white, stain, min(1, max(0, 0.62 - t) * 1.5 * streak + (0.25 if t < 0.03 else 0)))
        if detail == 2:
            return mix(c, gold, 0.55 if 0.55 < t < 0.8 else 0)
        edge = 0.5 - 0.05 * chance(int(a * 160), 3) - 0.035 * abs(math.sin(a * petals * math.pi))
        wash = min(1, max(0, (t - edge) / 0.05)) * min(1, max(0, (0.83 - t) / 0.1))
        u = (a * petals) % 1 - 0.5
        lobe = 1 - math.hypot(u / 0.34, (t - 0.8) / 0.2)
        wash *= 1 - min(1, max(0, lobe * 3.2))
        return mix(c, mix(amber, gold, min(1, wash * 1.25)), wash)
    grid = []
    for j in range(rows + 1):
        t = j / rows
        r, h = on_dome(t)
        grid.append([((cx + r * math.cos(-i * math.tau / count), y + h, cz + r * math.sin(-i * math.tau / count)), paint(i % count, t)) for i in range(count + 1)])
    for low, high in zip(grid, grid[1:]):
        for i in range(count):
            q = [low[i], low[i + 1], high[i + 1], high[i]]
            tinted(b, 'render', [p for p, _ in q], [c for _, c in q])
    r = on_dome(1)[0]
    b.face('render', [(cx + r * math.cos(-k * math.tau / 24), y + CROWN, cz + r * math.sin(-k * math.tau / 24)) for k in range(24)], LIME)


def eyes(b, s, v, y, k, detail):
    """The eyes that look out on four sides, half closed under long brows; the curl between them is the figure one."""
    def shape(top, foot, colour, mat='paint', lift=0.0, side=1, n=8):
        xs = [-1 + 2 * i / n for i in range(n + 1)]
        pts = [(side * (1.42 + x * 1.02) * k, y + foot(x) * k) for x in xs] + [(side * (1.42 + x * 1.02) * k, y + top(x) * k) for x in xs[::-1]]
        b.face(mat, [s.at(u, h, v + lift) for u, h in (pts if side > 0 else pts[::-1])], colour)
    bow = lambda x: 1 - x * x
    for side in (-1, 1):  # x runs from the nose outwards; the outer corner rises
        tilt = lambda x: 0.13 * x
        shape(lambda x: tilt(x) + 0.5 * bow(x) + 0.05, lambda x: tilt(x) - 0.3 * bow(x) - 0.05, '#1c2440', side=side)
        shape(lambda x: tilt(x) + 0.42 * bow(x), lambda x: tilt(x) - 0.24 * bow(x), '#f5f1e8', side=side, lift=0.012)
        if detail < 2:
            for r, colour, lift in ((0.33, BLUE, 0.02), (0.17, '#15131a', 0.028)):
                b.face('paint', [s.at(side * 1.4 * k + r * k * math.cos(q * math.tau / 10), y + 0.1 * k + r * k * math.sin(q * math.tau / 10), v + lift) for q in range(10)], colour)
            shape(lambda x: tilt(x) + 0.47 * bow(x), lambda x: tilt(x) + 0.2 * bow(x), '#d59c35', side=side, lift=0.036)
            shape(lambda x: tilt(x) + 0.22 * bow(x), lambda x: tilt(x) + 0.16 * bow(x), '#1c2440', side=side, lift=0.042)
            shape(lambda x: tilt(x) - 0.22 * bow(x), lambda x: tilt(x) - 0.3 * bow(x), RED, side=side, lift=0.03)
        shape(lambda x: 0.72 + 0.34 * bow(x * 0.9 - 0.1) + 0.05, lambda x: 0.68 + 0.26 * bow(x * 0.9 - 0.1), '#24356e', side=side, lift=0.015)
    if detail < 2:
        n = 16 if detail == 0 else 8
        curl = [(0.24 * (1 - 0.55 * i / n) * math.cos(1.9 - i / n * 7.2), -0.38 + 0.24 * (1 - 0.55 * i / n) * math.sin(1.9 - i / n * 7.2)) for i in range(n + 1)]
        curl = [(-0.06, 0.18)] + curl
        for (u0, h0), (u1, h1) in zip(curl, curl[1:]):
            d = math.hypot(u1 - u0, h1 - h0) or 1
            wx, wh = -(h1 - h0) / d * 0.035, (u1 - u0) / d * 0.035
            q = [s.at((u0 - wx) * k, y + (h0 - wh) * k, v + 0.03), s.at((u1 - wx) * k, y + (h1 - wh) * k, v + 0.03), s.at((u1 + wx) * k, y + (h1 + wh) * k, v + 0.03), s.at((u0 + wx) * k, y + (h0 + wh) * k, v + 0.03)]
            b.face('paint', q[::-1], '#8c2440')
            b.face('paint', q, '#8c2440')
        disc_(b, 'paint', s, 0, y + 0.72 * k, v + 0.03, 0.13 * k, '#f5f1e8')
        disc_(b, 'paint', s, 0, y + 0.72 * k, v + 0.036, 0.07 * k, RED)


def crest(b, s, v, y, detail):
    """The gilt gable over each pair of eyes, with the five Buddhas in relief."""
    pts = [(-3.1, y), (3.1, y), (2.9, y + 0.8), (1.25, y + 2.2), (0, y + 3.0), (-1.25, y + 2.2), (-2.9, y + 0.8)]
    lean = 0.3
    plate(b, 'gilt', s, pts, v, DEEP, lean=lean)
    plate(b, 'gilt', s, pts[::-1], v - 0.1, BRONZE, lean=lean)
    if detail == 2:
        return
    small = [(u * 0.88, y + 0.14 + (h - y) * 0.9) for u, h in pts]
    plate(b, 'gilt', s, small, v + 0.02, GILT, lean=lean)
    n = len(pts)
    for i in range(1, n):  # the beaded rim
        (u0, h0), (u1, h1) = pts[i], pts[(i + 1) % n]
        beam(b, 'gilt', s.at(u0, h0, v + 0.03 - (h0 - y) * lean), s.at(u1, h1, v + 0.03 - (h1 - y) * lean), 0.15, GILT)
        if detail == 0:
            bud(b, s.at(u0, h0 + 0.02, v - (h0 - y) * lean), 0.19)
    for u, h, k in ((0, 1.3, 1.0), (-1.0, 0.35, 0.72), (1.0, 0.35, 0.72), (-2.05, 0.28, 0.62), (2.05, 0.28, 0.62), (0, 0.3, 0.62)):
        out = v + 0.08 - h * lean
        disc_(b, 'gilt', s, u, y + h + 0.45 * k, out, 0.52 * k, DEEP, 10, 1.15)
        ball(b, 'gilt', s.at(u, y + h + 0.12 * k, out + 0.05), (0.4 * k, 0.13 * k, 0.12), GILT, s.yaw, 1 + detail)
        ball(b, 'gilt', s.at(u, y + h + 0.42 * k, out + 0.03), (0.2 * k, 0.28 * k, 0.1), GILT, s.yaw, 1 + detail)
        ball(b, 'gilt', s.at(u, y + h + 0.8 * k, out), (0.12 * k, 0.16 * k, 0.1), GILT, s.yaw, 1 + detail)


def crown(b, S, detail):
    """The cube, its cloth and cornice, the thirteen rings, the parasol and the pinnacle."""
    half = 3.05
    base, brow, top = CROWN - 0.35, 14.75, 16.35
    for side, q in ((k, S.turned(k)) for k in range(4)):
        b.face('gilt', [q.at(-half, base, half), q.at(half, base, half), q.at(half, top, half), q.at(-half, top, half)], '#c8953a')
        if detail < 2:  # sheets of copper, nailed
            q.box(b, 'gilt', 0, base + 0.55, half + 0.03, half * 2 + 0.12, 0.24, 0.08, GILT, skip=('back',))
            for u in (-1, 1):
                q.box(b, 'gilt', u * (half - 0.07), (base + brow) / 2, half + 0.02, 0.2, brow - base, 0.08, GILT, skip=('back',))
        eyes(b, q, half + 0.05, 13.55, 0.98, detail)
        # The cloth: red over green, drawn up in swags, tied under the cornice.
        n = (18, 9, 3)[detail]
        w = half + 0.42
        for i in range(n):
            u0, u1 = -w + 2 * w * i / n, -w + 2 * w * (i + 1) / n
            hang = lambda u: 0.32 * abs(math.sin((u / w + 1) * math.pi * 1.5))
            fold = lambda j: (0.09 if j % 2 else 0.0)
            for low, high, colour, out in ((14.72, 15.05, GREEN, 0.4), (15.0, 15.98, '#c81f26', 0.44)):
                d0, d1 = low - hang(u0) + 0.2, low - hang(u1) + 0.2
                b.face('cloth', [q.at(u0, d0, half + out + fold(i)), q.at(u1, d1, half + out + fold(i + 1)), q.at(u1, high + (0.2 if high < 15.5 else 0) - (hang(u1) if high < 15.5 else 0), half + out + fold(i + 1) * 0.4), q.at(u0, high + (0.2 if high < 15.5 else 0) - (hang(u0) if high < 15.5 else 0), half + out + fold(i) * 0.4)], colour)
        for j, colour in enumerate(('#ecc728', BLUE, '#efece4')):
            q.box(b, 'cloth', 0, 16.02 + j * 0.09, half + 0.42 + j * 0.03, w * 2 + 0.1, 0.09, 0.06, colour, skip=('back', 'top', 'bottom'))
        # The cornice in three courses, with its fringe of leaves and bells.
        for out, y0, tall, colour in ((0.45, 16.3, 0.2, DEEP), (0.72, 16.5, 0.22, GILT), (0.5, 16.72, 0.2, DEEP)):
            q.box(b, 'gilt', 0, y0 + tall / 2, half + out - 0.3, (half + out) * 2, tall, 0.6, colour, skip=('back',))
        if detail == 0:
            for i in range(17):
                u = -half - 0.6 + i * (2 * half + 1.2) / 16
                b.face('gilt', [q.at(u - 0.13, 16.5, half + 0.7), q.at(u, 16.2, half + 0.7), q.at(u + 0.13, 16.5, half + 0.7)], GILT)
                if i % 2:
                    bud(b, q.at(u, 16.9, half + 0.55), 0.22)
            lathe(b, 'gilt', q.at(half + 0.66, 15.9, half + 0.66), [(0.16, 0), (0.11, 0.2), (0.02, 0.32), (0.02, 0.6)], 6, GILT)
        crest(b, q, half + 0.35, 16.9, detail)
    tray(b, 'gilt', S, half + 0.7, half + 0.7, 16.72, DEEP)
    at = S.at(0, 0, 0)
    n = (32, 18, 10)[detail]
    lathe(b, 'gilt', at, [(2.75, 16.7), (2.75, 18.0)], n, DEEP)
    # Thirteen rings with dark between them, drawn in towards the top.
    y0, y1 = 17.4, 25.9
    if detail == 2:
        lathe(b, 'gilt', at, [(3.3, y0), (1.2, y1)], n, '#8f6a26')
    else:
        lathe(b, 'dark', at, [(2.75, y0), (0.95, y1)], n, '#14261f')
        step = (y1 - y0) / 13
        for i in range(13):
            t = i / 12
            r, h = 3.4 - 2.15 * t, y0 + i * step
            r2 = r - 0.1
            lathe(b, 'dark', at, [(r * 0.78, h + 0.1), (r - 0.05, h + 0.12)], n, '#14261f')
            lathe(b, 'gilt', at, [(r - 0.05, h + 0.12), (r, h + 0.14), (r2, h + 0.36), (r2 * 0.78, h + 0.38)], n, GILT if i % 2 else '#cf9a36')
    # The parasol: saffron cloth under a gilt crown with its fringe, then the pinnacle in its frame.
    lathe(b, 'cloth', at, [(1.45, 24.95), (1.62, 25.1), (1.5, 25.7), (1.72, 26.8)], n, SAFFRON)
    lathe(b, 'cloth', at, [(1.74, 26.55), (1.76, 26.85)], n, '#c81f26')
    lathe(b, 'gilt', at, [(1.6, 26.8), (2.12, 26.8), (2.18, 26.95), (2.02, 27.1), (2.05, 27.6), (2.2, 27.7), (2.15, 27.85), (1.75, 28.05), (1.25, 28.45), (0.7, 28.65), (0.55, 28.7)], n, GILT)
    if detail == 0:
        for k in range(24):
            a = k * math.tau / 24
            c = lambda w, r, h: S.at(r * math.sin(a + w), h, r * math.cos(a + w))
            b.face('gilt', [c(-0.1, 2.13, 26.82), c(0, 2.15, 26.45), c(0.1, 2.13, 26.82)], DEEP)
            b.face('gilt', [c(-0.07, 2.1, 27.72), c(0.07, 2.1, 27.72), c(0, 2.12, 28.02)], DEEP)
    lathe(b, 'gilt', at, [(0.6, 28.6), (0.72, 28.9), (0.35, 29.2), (0.6, 29.6), (0.3, 30.0), (0.16, 30.3), (0.36, 30.6), (0.14, 31.0), (0.22, 31.3), (0.05, 31.7), (0.03, 33.0)], max(6, n // 3), GILT)
    if detail < 2:
        for k in range(4):
            q = S.turned(k)
            beam(b, 'gilt', q.at(0.85, 28.5, 0.85), q.at(0.1, 31.5, 0.1), 0.08, GILT)


def niche(b, hard, s, detail, great=True):
    """One of the gilt shrines let into the dome: a Buddha behind his door under stepped roofs, or his consort's,
    of stone with a gilt hood. `s` faces out from the dome."""
    small = min(2, detail + 1)
    if not great:
        s.box(b, 'stone', 0, 0.45, 0, 2.0, 0.9, 1.8, STONE, skip=('bottom',))
        s.box(b, 'stone', 0, 1.75, -0.1, 1.45, 1.8, 1.4, '#ded7c8', skip=('bottom', 'top'))
        s.box(b, 'stone', 0, 2.7, 0, 1.9, 0.16, 1.8, STONE)
        s.box(b, 'dark', 0, 1.65, 0.62, 0.75, 1.15, 0.03, SHADOW, skip=('back',))
        if detail < 2:
            arc = [s.at(0.72 * math.cos(k * math.pi / 8), 2.2 + 0.62 * math.sin(k * math.pi / 8), 0.74) for k in range(9)]
            b.face('gilt', arc, GILT)
            ball(b, 'gilt', s.at(0, 1.5, 0.64), (0.24, 0.36, 0.08), GILT, s.yaw, small)
            for u in (-1, 1):
                s.box(b, 'gilt', u * 0.52, 1.7, 0.68, 0.14, 1.5, 0.12, DEEP, skip=('back',))
        slope(b, 'gilt', s, (0.98, 0.92), 2.78, (0.6, 0.58), 3.2, GILT)
        lathe(b, 'gilt', s.at(0, 3.18, 0), [(0.66, 0), (0.7, 0.25), (0.5, 0.6), (0.2, 0.8)], (12, 8, 5)[detail], GILT)
        finial(b, s.at(0, 3.95, 0), 0.5, sides=6)
        if hard is not None:
            s.box(hard, 'collision', 0, 1.5, 0, 2.0, 3, 1.8)
        return
    s.box(b, 'stone', 0, 0.35, 0, 3.3, 0.7, 2.5, DARK_STONE, skip=('bottom',))
    s.box(b, 'gilt', 0, 0.85, 0, 2.9, 0.3, 2.2, DEEP)
    s.box(b, 'gilt', 0, 2.25, -0.15, 2.3, 2.6, 1.8, '#c4923a', skip=('bottom', 'top'))
    s.box(b, 'dark', 0, 1.95, 0.78, 0.95, 1.6, 0.03, SHADOW, skip=('back',))
    if hard is not None:
        s.box(hard, 'collision', 0, 1.8, 0, 3.2, 3.6, 2.4)
    if detail < 2:
        ball(b, 'gilt', s.at(0, 1.42, 0.82), (0.36, 0.14, 0.08), GILT, s.yaw, small)
        ball(b, 'gilt', s.at(0, 1.85, 0.82), (0.2, 0.34, 0.08), GILT, s.yaw, small)
        ball(b, 'gilt', s.at(0, 2.3, 0.82), (0.12, 0.16, 0.08), GILT, s.yaw, small)
        for k, (w, v, colour) in enumerate(((0.56, 0.84, GILT), (0.74, 0.8, DEEP))):
            for u in (-1, 1):
                s.box(b, 'gilt', u * w, 1.98, v, 0.13, 1.9, 0.12, colour, skip=('back',))
        for u in (-1, 1):  # pillars, and copper sheets beaten with figures on the flanks
            lathe(b, 'gilt', s.at(u * 1.12, 1.0, 0.98), [(0.15, 0), (0.15, 0.3), (0.09, 0.45), (0.12, 1.2), (0.09, 1.6), (0.17, 1.95), (0.17, 2.1)], 6, GILT)
            if detail == 0:
                q = s.turned(u)
                for a in (-0.35, 0.4):
                    disc_(b, 'gilt', q, a - 0.1 * u, 2.3, 1.18, 0.28, GILT, 8, 1.5)
        for r, v, colour in ((1.0, 0.92, DEEP), (0.8, 0.96, GILT), (0.42, 1.0, BRONZE)):
            arc = [s.at(r * math.cos(k * math.pi / 10), 2.85 + r * 0.95 * math.sin(k * math.pi / 10), v) for k in range(11)]
            b.face('gilt', arc, colour)
        ball(b, 'gilt', s.at(0, 3.1, 1.02), (0.18, 0.26, 0.06), GILT, s.yaw, small)
    y = 3.5
    for w, d, tall in ((1.72, 1.4, 0.5), (1.4, 1.12, 0.48), (1.08, 0.86, 0.46)):
        s.box(b, 'gilt', 0, y + 0.06, -0.05, w * 2, 0.12, d * 2, GILT, skip=('top',) if detail else ())
        slope(b, 'gilt', Spot(*[s.at(0, 0, -0.05)[i] for i in (0, 2)], s.yaw, s.base), (w - 0.03, d - 0.03), y + 0.12, (w * 0.7, d * 0.7), y + 0.12 + tall * 0.55, '#d09c38')
        s.box(b, 'gilt', 0, y + tall * 0.8, -0.05, w * 1.36, tall * 0.55, d * 1.36, DEEP, skip=('bottom',))
        if detail == 0:
            for u in (-1, 0, 1):
                bud(b, s.at(u * (w - 0.12), y + 0.12, d - 0.15), 0.2)
        y += tall
    for u, k in ((0, 0.72), (-0.45, 0.52), (0.45, 0.52)):
        finial(b, s.at(u, y, -0.05), k, sides=(6, 5, 4)[detail])
    if detail < 2:  # an arch of gilt over the pinnacles
        arc = [(0.78 * math.cos(k * math.pi / 8), y + 0.1 + 1.25 * math.sin(k * math.pi / 8)) for k in range(9)]
        for p, q in zip(arc, arc[1:]):
            beam(b, 'gilt', s.at(p[0], p[1], 0.12), s.at(q[0], q[1], 0.12), 0.09, DEEP)


def stupa(b, hard, shapes, ground, detail, anchors):
    c = middle([tuple(p) for p in shapes['cube']])
    cx, cz = c
    y = TOP + 0.1
    S = Spot(cx, cz, TURN, y)
    n = (96, 40, 20)[detail]
    foot = (cx, y, cz)
    # Stone kerb, the drum behind the wheels, and the ledge that covers them.
    lathe(b, 'stone', foot, [(14.1, -0.6), (14.1, 0.28), (13.9, 0.34), (12.9, 0.36)], n, STONE)
    lathe(b, 'render', foot, [(12.95, 0.3), (12.95, 1.7), (13.1, 1.75), (13.1, 2.0), (12.6, 2.12)], n, CREAM)
    if hard is not None:
        lathe(hard, 'collision', foot, [(14.1, -0.4), (14.1, 0.34), (13.75, 0.34), (13.75, 2.2), (12.6, 2.3), (10.5, 8), (3, 12)], 28, LIME)
    taken = [math.atan2(p[0] - cx, p[1] - cz) for p in shapes_niches(shapes)]
    free = lambda a, room: all(abs((a - t + math.pi) % math.tau - math.pi) > room for t in taken)
    wheels = (120, 60, 0)[detail]
    for k in range(wheels):
        a = k * math.tau / wheels
        if not free(a, 0.1):
            continue
        x, z = cx + 13.35 * math.sin(a), cz + 13.35 * math.cos(a)
        if k % 6 == 0:
            b.box('dark', (x, y + 1.12, z), (0.12, 1.6, 0.34), '#1d1c1c', a)
        else:
            lathe(b, 'gilt', (x, y + 0.62, z), [(0.06, 0), (0.19, 0.08), (0.2, 0.78), (0.06, 0.86)] if detail == 0 else [(0.18, 0.05), (0.18, 0.8)], 7 if detail == 0 else 4, ('#a8662c', '#8f5a26', GILT)[k % 3])
    # The black iron rail over the wheels, with its row of crests.
    rail = (120, 48, 20)[detail]
    for k in range(rail):
        a0, a1 = k * math.tau / rail, (k + 1) * math.tau / rail
        if not free((a0 + a1) / 2, 0.09):
            continue
        p = lambda a, r, h: (cx + r * math.sin(a), y + h, cz + r * math.cos(a))
        for h0, h1 in ((1.62, 1.95), (0.46, 0.56)) if detail < 2 else ((0.5, 1.95),):
            b.face('dark', [p(a0, 13.6, h0), p(a1, 13.6, h0), p(a1, 13.6, h1), p(a0, 13.6, h1)], '#262423')
        b.face('dark', [p(a0, 13.6, 1.95), p(a1, 13.6, 1.95), p(a1, 13.0, 2.02), p(a0, 13.0, 2.02)], '#33302e')
        if detail == 0:
            m = (a0 + a1) / 2
            b.face('dark', [p(a0 + 0.008, 13.6, 1.95), p(a1 - 0.008, 13.6, 1.95), p(m, 13.6, 2.3)], '#262423')
    dome(b, cx, cz, y, detail)
    crown(b, S, detail)
    for i, p in enumerate(shapes_niches(shapes)):
        a = math.atan2(p[0] - cx, p[1] - cz)
        r = 13.0 if i < 5 else 13.1
        niche(b, hard, Spot(cx + r * math.sin(a), cz + r * math.cos(a), a, y + 0.1), detail, i < 5)
    # Garlands from the parasol to the roofs and poles about it.
    for k, (p, wide) in enumerate(anchors):
        start = S.at(0, 25.6, 0)
        d = math.dist((p[0], p[2]), (cx, cz))
        start = (cx + (p[0] - cx) / d * 1.75, start[1], cz + (p[2] - cz) / d * 1.75)
        if detail < 2 or k % 3 == 0:
            garland(b, start, p, 2.2 + 1.6 * chance(k, 4), detail, seed=k)
    return c


def shapes_niches(shapes):
    return shapes['niches']


# ---- the white towers ---------------------------------------------------------------------------------

def tower(b, hard, ring, detail, shrine=None):
    """Pratappur or Anantapur: a round foot, bands of brick red, a tall fluted body with rows of little holes, and a
    white cap with a gilt lotus. `shrine`: the heading of the small shrine let into Anantapur."""
    cx, cz = middle(ring)
    at = (cx, TOP + 0.08, cz)
    s = Spot(cx, cz, TURN, at[1])
    n = (40, 24, 12)[detail]
    lathe(b, 'stone', at, [(4.35, -0.5), (4.35, 0.35), (4.0, 0.42), (4.0, 0.75), (3.6, 0.8)], n, STONE)
    lathe(b, 'render', at, [(3.72, 0.78), (3.72, 1.1), (3.5, 1.25), (3.5, 2.1), (3.6, 2.18), (3.6, 2.3), (3.45, 2.4), (3.45, 3.5), (3.6, 3.6), (3.6, 3.75), (3.48, 3.82), (3.48, 4.3)], n, LIME)
    for y0, r, colour, mat in ((4.3, 3.74, MAROON, 'render'), (4.56, 3.62, LIME, 'render'), (4.8, 3.86, MAROON, 'render'), (5.06, 3.66, LIME, 'render')):
        lathe(b, mat, at, [(r - 0.2, y0), (r, y0 + 0.04), (r, y0 + 0.24), (r - 0.24, y0 + 0.28)], n, colour)
    # The fluted body: ribs and hollows by turns.
    ribs = (22, 14, 8)[detail]
    steps = (12, 5, 3)[detail]
    def r_at(t):
        return 3.3 + 0.16 * math.sin(min(1, t * 2.4) * math.pi / 2) - 1.0 * t ** 1.9
    def loop(t, y):
        out = []
        for k in range(ribs):
            a = k * math.tau / ribs
            for w, f in (((-0.3, 1.0), (0.3, 1.0), (0.5, 0.962)) if detail == 0 else ((0, 1.0), (0.5, 0.95))):
                q = a + w * math.tau / ribs
                out.append((cx + r_at(t) * f * math.cos(-q), at[1] + y, cz + r_at(t) * f * math.sin(-q)))
        return out
    y0, y1 = 5.3, 15.0
    rows = [loop(k / steps, y0 + (y1 - y0) * k / steps) for k in range(steps + 1)]
    m = len(rows[0])
    for i, (low, high) in enumerate(zip(rows, rows[1:])):
        for k in range(m):
            j = (k + 1) % m
            tone = 1 - 0.13 * chance(k // 3, 7) * (1 - i / steps)
            b.face('render', [low[k], low[j], high[j], high[k]], LIME, shade=[tone] * 4)
    if detail == 0:
        for k in range(0, ribs, 2):
            for i in range(8):
                t = 0.08 + i * 0.115
                a = k * math.tau / ribs
                o = Spot(cx, cz, math.pi / 2 + a, at[1])
                disc_(b, 'dark', o, 0, y0 + (y1 - y0) * t, r_at(t) * 0.995 + 0.03, 0.1, '#3a342e', 6, 1.3)
    # Shoulder: a gilt fringe, a red moulding, the fluted cap.
    r = r_at(1)
    lathe(b, 'render', at, [(r - 0.05, 14.95), (r + 0.08, 15.05), (r + 0.1, 15.5), (r + 0.18, 15.55)], n, '#d8b04a')
    if detail == 0:
        for k in range(44):
            a = k * math.tau / 44
            o = Spot(cx, cz, a, at[1])
            o.box(b, 'render', 0, 15.27, r + 0.15, 0.13, 0.5, 0.06, LIME if k % 2 else '#b98a2c', skip=('back', 'top', 'bottom'))
    lathe(b, 'render', at, [(r + 0.18, 15.55), (r + 0.22, 15.7), (r + 0.1, 15.95), (r + 0.16, 16.05), (r, 16.15)], n, MAROON)
    lathe(b, 'render', at, [(r - 0.02, 16.12), (r - 0.2, 16.5), (r - 0.75, 17.1), (r - 1.4, 17.7), (r - 1.6, 18.05)], n, LIME)
    if detail == 0:
        for k in range(20):
            o = Spot(cx, cz, k * math.tau / 20, at[1])
            beam(b, 'render', o.at(0, 16.4, r - 0.12), o.at(0, 17.7, r - 1.37), 0.11, CREAM)
    lathe(b, 'gilt', at, [(0.85, 17.95), (1.05, 18.15), (1.0, 18.35), (0.6, 18.5), (0.78, 18.7), (0.72, 18.95), (0.38, 19.1), (0.5, 19.35), (0.2, 19.65), (0.1, 19.8), (0.2, 20.0), (0.03, 20.35), (0.02, 21.0)], (14, 9, 6)[detail], GILT)
    for k in range(4):
        q = s.turned(k)
        if detail < 2:
            q.box(b, 'render', 0, 2.05, 3.5, 1.3, 2.1, 0.3, LIME, skip=('back',))
            q.box(b, 'wood', 0, 1.95, 3.6, 0.85, 1.7, 0.16, TIMBER, skip=('back',))
            q.box(b, 'dark', 0, 1.9, 3.66, 0.55, 1.4, 0.08, SHADOW, skip=('back',))
            q.box(b, 'render', 0, 3.15, 3.52, 1.6, 0.16, 0.4, MAROON)
            plate(b, 'render', q, [(-0.65, 5.35), (0.65, 5.35), (0.12, 6.7), (-0.12, 6.7)], 3.72, MAROON)
            plate(b, 'render', q, [(-0.35, 5.42), (0.35, 5.42), (0.0, 6.2)], 3.75, LIME)
    if shrine is not None:
        q = Spot(cx, cz, shrine, at[1])
        q.box(b, 'render', 0, 3.3, 3.55, 2.5, 6.6, 1.9, LIME, skip=('bottom',))
        for y, tall, grow, colour in ((4.4, 0.22, 0.2, MAROON), (4.85, 0.22, 0.26, MAROON), (6.6, 0.2, 0.3, MAROON), (6.8, 0.2, 0.46, '#d8b04a')):
            q.box(b, 'render', 0, y, 3.55, 2.5 + grow * 2, tall, 1.9 + grow * 2, colour)
        p = Spot(*[q.at(0, 0, 3.55)[i] for i in (0, 2)], shrine, at[1])
        p.box(b, 'dark', 0, 5.7, 0.96, 0.6, 0.95, 0.04, SHADOW, skip=('back',))
        door(b, p, 0.9, 0.96, 0.95, 1.9, detail)
        for k, (w0, y0, w1, y1_, colour) in enumerate(((1.45, 6.9, 1.05, 7.7, '#9c4a34'), (1.15, 7.7, 0.75, 8.6, '#b07a3a'), (0.85, 8.6, 0.4, 9.7, '#9c4a34'))):
            slope(b, 'tiles', p, (w0, w0 * 0.85), y0, (w1 * 0.9, w1 * 0.76), y1_, colour)
        finial(b, p.at(0, 9.6, 0), 0.8, sides=6)
    if hard is not None:
        lathe(hard, 'collision', at, [(4.35, -0.4), (4.35, 0.5), (3.7, 0.8), (3.6, 9)], 14, LIME)


# ---- temples and monasteries -----------------------------------------------------------------------------

def spot_of(shapes, name, facing, ground=None, level=TOP + 0.08):
    c, yaw, w, d = fit([tuple(p) for p in shapes[name]], facing)
    return Spot(c[0], c[1], yaw, level if ground is None else ground), w, d


def harati(b, hard, shapes, detail):
    """Harati Ajima's temple: gilt from the ground up, screens of brass between stone pillars, two roofs of gilt
    sheet with turned-up corners."""
    s, w, d = spot_of(shapes, 'harati', math.pi / 2)
    s.box(b, 'stone', 0, 0.05, 0, 7.4, 0.5, 7.4, STONE, skip=('bottom',))
    hw = 2.5
    s.box(b, 'brick', 0, 1.85, 0, hw * 2, 3.3, hw * 2, '#e8c0a4', skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, 2, 0, hw * 2 + 0.3, 4, hw * 2 + 0.3)
        s.box(hard, 'collision', 0, 0.05, 0, 7.4, 0.5, 7.4)
    for side, q, half, out in sides(s, hw, hw):
        if detail < 2:
            for u in (-1, -0.33, 0.33, 1):
                q.box(b, 'stone', u * (half - 0.12), 1.7, out + 0.1, 0.26, 2.8, 0.28, '#d8d2c6', skip=('bottom', 'back'))
            for i, u in enumerate((-0.665, 0, 0.665)):
                wide = half * 0.5
                q.box(b, 'gilt', u * half, 0.75, out + 0.05, wide, 0.85, 0.1, '#e2b23a', skip=('back', 'bottom'))
                b.face('gilt', [q.at(u * half - wide / 2, 1.2, out + 0.06), q.at(u * half + wide / 2, 1.2, out + 0.06), q.at(u * half + wide / 2, 2.95, out + 0.06), q.at(u * half - wide / 2, 2.95, out + 0.06)], '#7d5a24')
                if detail == 0:  # the brass grille
                    for j in range(7):
                        a = u * half - wide / 2 + (j + 0.5) * wide / 7
                        b.face('gilt', [q.at(a - 0.05, 1.2, out + 0.09), q.at(a + 0.05, 1.2, out + 0.09), q.at(a + 0.05, 2.95, out + 0.09), q.at(a - 0.05, 2.95, out + 0.09)], '#e2b23a')
                    for j in range(8):
                        h = 1.3 + j * 0.21
                        b.face('gilt', [q.at(u * half - wide / 2, h, out + 0.1), q.at(u * half + wide / 2, h, out + 0.1), q.at(u * half + wide / 2, h + 0.09, out + 0.1), q.at(u * half - wide / 2, h + 0.09, out + 0.1)], '#d9a636')
                if i != 1 and detail == 0:  # little prayer wheels under each side screen
                    for j in range(5):
                        lathe(b, 'gilt', q.at(u * half - 0.48 + j * 0.24, 2.0, out + 0.17), [(0.03, 0), (0.09, 0.05), (0.09, 0.35), (0.03, 0.4)], 5, '#9a5a28')
            for r, v, colour in ((0.95, 0.24, DEEP), (0.78, 0.28, GILT), (0.4, 0.32, BRONZE)):
                b.face('gilt', [q.at(r * math.cos(k * math.pi / 10), 2.75 + r * 1.05 * math.sin(k * math.pi / 10), out + v) for k in range(11)], colour)
            if detail == 0:
                ball(b, 'gilt', q.at(0, 3.0, out + 0.34), (0.2, 0.28, 0.07), GILT, q.yaw, 1)
        q.box(b, 'gilt', 0, 3.2, out + 0.12, half * 2 + 0.4, 0.3, 0.3, '#c4923a')
        if detail < 2:
            for i in range(7 if detail == 0 else 3):
                u = -half + (i + 0.5) * 2 * half / (7 if detail == 0 else 3)
                beam(b, 'gilt', q.at(u, 3.15, out + 0.15), q.at(u, 4.2, out + 1.25), 0.14, '#8f6a2c')
    slope(b, 'wood', s, (hw, hw), 3.4, (hw + 1.35, hw + 1.35), 4.25, '#6b4a2c')
    fringe = [RED, '#f0e6d2']
    sheet_roof(b, s, 4.2, 4.2, 4.3, 1.8, 1.8, 1.45, '#d3a03a', detail, fringe=fringe)
    s.box(b, 'gilt', 0, 6.25, 0, 3.3, 1.3, 3.3, '#6e4f22', skip=('bottom',))
    for side, q, half, out in sides(s, 1.65, 1.65):
        if detail < 2:
            for u in (-0.95, 0, 0.95):
                lattice(b, q, u, 5.95, out + 0.05, 0.75, 0.7)
            q.box(b, 'gilt', 0, 5.85, out + 0.1, half * 2 + 0.2, 0.14, 0.2, GILT)
    slope(b, 'wood', s, (1.65, 1.65), 6.75, (2.45, 2.45), 7.45, '#5a3a22')
    sheet_roof(b, s, 2.75, 2.75, 7.5, 0.3, 0.3, 1.15, '#c08f34', detail, fringe=['#6e1f1c', '#b98a2c'])
    finial(b, s.at(0, 8.6, 0), 0.95, sides=(10, 6, 5)[detail])
    if detail < 2:
        for k in range(4):
            beam(b, 'gilt', s.turned(k).at(0.5, 8.75, 0.5), s.turned(k).at(0.05, 10.3, 0.05), 0.07, GILT)
    if detail == 0:
        for u in (-1, 1):
            lion(b, s, u * 1.9, 0.3, 3.2, 0.6)


def walls_of(b, hard, ring, base, y0, y1, mat, colour, high=6):
    """Upright walls round an outline."""
    for e, length in edges_of(ring, lambda x, z: base):
        k = length / 2
        b.face(mat, [e.at(-k, y0, 0), e.at(k, y0, 0), e.at(k, y1, 0), e.at(-k, y1, 0)], colour, uv=[(0, y0 / 2), (k, y0 / 2), (k, y1 / 2), (0, y1 / 2)])
        if hard is not None:
            hard.face('collision', [e.at(-k, y0, 0), e.at(k, y0, 0), e.at(k, min(y1, high), 0), e.at(-k, min(y1, high), 0)])


def lid(b, mat, ring, y, colour):
    """A flat top on any outline."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in ring]]):
        p = [ring[i] for i in tri]
        if (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) < 0:
            p = p[::-1]
        b.face(mat, [(x, y, z) for x, z in p], colour)


def rim(b, ring, base, y, tall, reach, mat, colour, inner=0.0):
    """A moulding that stands out all round an outline; with `inner` it is a parapet with a top and an inside."""
    out = moved(ring, reach)
    walls_of(b, None, out, base, y, y + tall, mat, colour)
    back = moved(ring, -inner) if inner else ring
    n = len(ring)
    turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) > 0
    for i in range(n):
        j = (i + 1) % n
        for h, flip in ((y + tall, turn), (y, not turn)):
            q = [(out[i][0], base + h, out[i][1]), (out[j][0], base + h, out[j][1]), (back[j][0], base + h, back[j][1]), (back[i][0], base + h, back[i][1])]
            b.face(mat, q[::-1] if flip else q, colour)
        if inner:
            q = [(back[i][0], base + y, back[i][1]), (back[j][0], base + y, back[j][1]), (back[j][0], base + y + tall, back[j][1]), (back[i][0], base + y + tall, back[i][1])]
            b.face(mat, q if turn else q[::-1], colour)


def pane(b, s, u, y, v, w, h, frame, detail, shutters=None):
    """A glazed window with painted frame, and shutters if it has them."""
    s.box(b, 'dark', u, y + h / 2, v + 0.03, w, h, 0.05, '#2a3038', skip=('back',))
    if detail == 2:
        return
    s.box(b, 'paint', u, y + h + 0.06, v + 0.07, w + 0.24, 0.12, 0.14, frame, skip=('back',))
    s.box(b, 'paint', u, y - 0.05, v + 0.09, w + 0.3, 0.1, 0.18, frame, skip=('back',))
    if detail == 0:
        for a in (-0.5, 0, 0.5):
            s.box(b, 'paint', u + a * w, y + h / 2, v + 0.07, 0.07, h, 0.08, frame, skip=('back', 'top', 'bottom'))
        s.box(b, 'paint', u, y + h * 0.68, v + 0.07, w, 0.06, 0.07, frame, skip=('back',))
    if shutters:
        for a in (-1, 1):
            s.box(b, 'paint', u + a * (w * 0.75 + 0.05), y + h / 2, v + 0.05, w * 0.48, h, 0.07, shutters, skip=('back',))


def tank(b, x, y, z, detail, colour='#1b1c1e'):
    lathe(b, 'metal', (x, y, z), [(0.55, 0), (0.58, 0.1), (0.58, 0.95), (0.42, 1.12), (0.2, 1.18), (0.18, 1.3), (0.01, 1.3)], (12, 7, 5)[detail], colour)


def karmaraja(b, hard, shapes, detail):
    """Karmaraja Mahavihar, the cream monastery whose flat roof fills the front of the user's picture."""
    ring = [tuple(p) for p in shapes['karmaraja']]
    base, high = TOP - 0.1, 7.4
    cream, trim = '#ecd9a0', '#e2bd62'
    walls_of(b, hard, ring, base, -0.6, high, 'render', cream)
    lid(b, 'concrete', ring, base + high - 0.02, '#d9d2c4')
    rim(b, ring, base, high - 0.4, 1.15, 0.28, 'render', trim, 0.32)
    rim(b, ring, base, 3.55, 0.28, 0.14, 'render', MAROON)
    rim(b, ring, base, high - 0.75, 0.35, 0.1, 'render', MAROON)
    for e, length in edges_of(ring, lambda x, z: base):
        n = max(1, int(length / 2.6))
        for i in range(n):
            u = -length / 2 + (i + 0.5) * length / n
            for y in (1.15, 4.4):
                pane(b, e, u, y, 0, 1.25, 1.45, '#7a2a22', detail)
        if detail < 2 and length > 13:  # the porch and door on the long side, by the lane
            d = Spot(e.x, e.z, e.yaw, base)
            d.box(b, 'render', 0, 1.5, 0.35, 3.2, 3.2, 0.7, MAROON, skip=('back', 'bottom'))
            door(b, d, 0.15, 0.72, 1.5, 2.2, detail)
    # On the roof: beams, the water tower and black tanks, as the picture shows.
    c = middle(ring)
    s = Spot(c[0], c[1], fit(ring, 0)[1], base)
    for u in (-4.2, 1.2, 5.2):
        s.box(b, 'render', u, high + 0.12, 0, 0.5, 0.3, 10, trim, skip=('bottom',))
    lathe(b, 'render', s.at(-1.6, high, 3.0), [(1.05, 0), (1.05, 1.7), (1.18, 1.72), (1.18, 1.95), (0.4, 2.0), (0.4, 2.2), (0.01, 2.2)], (18, 10, 6)[detail], trim)
    for u, v in ((3.0, -3.5), (3.9, -2.4), (2.6, -2.2)):
        tank(b, *s.at(u, high + 0.4, v), detail)
    if detail < 2:
        s.box(b, 'metal', 3.2, high + 0.3, -2.8, 2.8, 0.1, 2.8, '#5a5a58')


def drukpa(b, hard, shapes, ground, detail):
    """The Drukpa Kagyu monastery west of the stupa: yellow walls, maroon cornices one above another, and a gilt
    canopy on its roof terrace."""
    ring = [tuple(p) for p in shapes['drukpa']]
    base = TOP + 0.05
    yellow, wine, rose = '#ecc76a', '#7b2320', '#c98a78'
    walls_of(b, hard, ring, base, -2.2, 7.0, 'render', yellow)
    lid(b, 'concrete', ring, base + 7.0, '#c4aaa0')
    for y, tall, reach, colour in ((3.35, 0.3, 0.3, wine), (3.65, 0.22, 0.18, '#d9a83e'), (6.2, 0.45, 0.35, wine), (6.65, 0.2, 0.55, '#d9a83e'), (6.85, 0.5, 0.42, wine)):
        rim(b, ring, base, y, tall, reach, 'render', colour)
    rim(b, ring, base, 7.3, 0.85, 0.12, 'render', rose, 0.3)
    rim(b, ring, base, 8.12, 0.14, 0.2, 'render', wine, 0.38)
    for e, length in edges_of(ring, lambda x, z: base):
        n = int(length / 2.0)
        for i in range(n):
            u = -length / 2 + (i + 0.5) * length / n
            pane(b, e, u, 0.95, 0, 1.2, 1.7, wine, detail)
            pane(b, e, u, 4.15, 0, 1.25, 1.55, '#2f5f8a', detail)
            if detail == 0:  # the white pleated valance over each window
                for j in range(5):
                    plate(b, 'cloth', e, [(u - 0.75 + j * 0.3, 5.75), (u - 0.6 + j * 0.3, 5.75), (u - 0.45 + j * 0.3, 5.75), (u - 0.45 + j * 0.3, 6.05), (u - 0.75 + j * 0.3, 6.05)], 0.2, ('#f0ece2', BLUE, RED)[j % 3])
    c = (-7383.6, -2757.0)
    s = Spot(c[0], c[1], TURN + math.pi / 2, base)
    s.box(b, 'render', -1.2, 8.5, -1.5, 7.0, 3.0, 4.2, yellow, skip=('bottom',))
    for y, tall, grow, colour in ((9.7, 0.35, 0.35, wine), (10.05, 0.2, 0.5, '#d9a83e'), (10.25, 0.4, 0.3, wine)):
        s.box(b, 'render', -1.2, y + tall / 2, -1.5, 7.0 + grow * 2, tall, 4.2 + grow * 2, colour)
    for u in (-3.2, -1.2, 0.8):
        pane(b, s, u, 8.0, 0.6, 1.1, 1.3, wine, detail)
    # The canopy: a small shrine room under a wide gilt roof.
    p = Spot(*[s.at(1.6, 0, 2.6)[i] for i in (0, 2)], s.yaw, base)
    p.box(b, 'render', 0, 8.6, 0, 2.6, 3.2, 2.6, wine, skip=('bottom',))
    if detail < 2:
        for k in range(4):
            q = p.turned(k)
            pane(b, q, 0, 8.2, 1.3, 1.3, 1.4, '#d9a83e', detail)
            q.box(b, 'gilt', 0, 10.15, 1.45, 3.2, 0.3, 0.4, GILT)
    sheet_roof(b, p, 2.7, 2.7, 10.35, 0.75, 0.75, 1.0, '#e0aa35', detail)
    p.box(b, 'gilt', 0, 11.6, 0, 1.3, 0.5, 1.3, DEEP)
    sheet_roof(b, p, 1.2, 1.2, 11.9, 0.1, 0.1, 0.7, '#e0aa35', detail)
    finial(b, p.at(0, 12.5, 0), 0.7, sides=6)
    if detail < 2:
        wheel(b, Spot(*[s.at(-1.2, 0, 1.0)[i] for i in (0, 2)], s.yaw, base), 0, 10.7, 0, 0.8, detail)


def wheel(b, s, u, y, v, k, detail):
    """The gilt wheel of the law between its two deer."""
    n = 16 if detail == 0 else 8
    for a in range(n):
        p = lambda t, r: s.at(u + r * k * math.cos(t * math.tau / n), y + 0.62 * k + r * k * math.sin(t * math.tau / n), v)
        beam(b, 'gilt', p(a, 0.52), p(a + 1, 0.52), 0.11 * k, GILT)
    for a in range(4):
        t = a * math.pi / 4
        beam(b, 'gilt', s.at(u - 0.5 * k * math.cos(t), y + (0.62 - 0.5 * math.sin(t)) * k, v), s.at(u + 0.5 * k * math.cos(t), y + (0.62 + 0.5 * math.sin(t)) * k, v), 0.06 * k, DEEP)
    ball(b, 'gilt', s.at(u, y + 0.62 * k, v), (0.14 * k, 0.14 * k, 0.09 * k), GILT, s.yaw, 1)
    for a in (-1, 1):
        ball(b, 'gilt', s.at(u + a * 1.15 * k, y + 0.22 * k, v), (0.34 * k, 0.17 * k, 0.15 * k), GILT, s.yaw, 1)
        limb(b, 'gilt', s.at(u + a * 0.95 * k, y + 0.28 * k, v), s.at(u + a * 0.82 * k, y + 0.62 * k, v), 0.09 * k, 0.06 * k, GILT, 5)
        ball(b, 'gilt', s.at(u + a * 0.76 * k, y + 0.68 * k, v), (0.13 * k, 0.08 * k, 0.07 * k), GILT, s.yaw, 1)


def hall(b, hard, s, w, d, high, detail, mat, colour, roof, storeys=1, frame=None, shutters=None, reach=1.0, lean=0.42, foot=-0.5, trim=None, screens=True, front=0):
    """A small sanctuary: a plastered or brick box under a hipped roof of black sheet, tiles or gilt."""
    s.box(b, 'stone', 0, 0.02, 0, w + 0.7, 0.5, d + 0.7, STONE, skip=('bottom',))
    s.box(b, mat, 0, (high + foot) / 2, 0, w, high - foot, d, colour, skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, high / 2, 0, w + 0.1, high, d + 0.1)
        s.box(hard, 'collision', 0, 0.02, 0, w + 0.7, 0.5, d + 0.7)
    trim = trim or colour
    for side, q, half, out in sides(s, w / 2, d / 2):
        for f in range(storeys):
            y = 0.25 + f * (high - 0.3) / storeys
            tall = (high - 0.3) / storeys
            if f:
                q.box(b, mat, 0, y, out + 0.06, half * 2 + 0.16, 0.2, 0.14, trim)
            n = max(1, round(half * 2 / 2.3))
            for i in range(n):
                u = -half + (i + 0.5) * 2 * half / n
                if f == 0 and side == front and i == n // 2:
                    d_ = Spot(*[q.at(u, 0, 0)[k] for k in (0, 2)], q.yaw, q.base)
                    door(b, d_, y, out, min(1.3, half), min(2.0, tall - 0.7), detail)
                elif screens:
                    window(b, q, u, y + tall * 0.35, out, 0.75, min(1.15, tall * 0.42), max(detail, 1) if side != front else detail)
                else:
                    pane(b, q, u, y + tall * 0.28, out, 0.85, min(1.4, tall * 0.5), frame or CREAM, detail, shutters)
        q.box(b, mat, 0, high - 0.12, out + 0.08, half * 2 + 0.3, 0.24, 0.18, trim)
        if detail == 0:
            m = max(2, int(half * 2 / 1.1))
            for i in range(m + 1):
                u = -half + 0.1 + i * (2 * half - 0.2) / m
                beam(b, 'wood', q.at(u, high - 0.85, out + 0.04), q.at(u, high - 0.05, out + reach * 0.85), 0.11, TIMBER_DARK)
    ew, ed = w / 2 + reach, d / 2 + reach
    mat_, tint = roof
    ridge = max(0.12, abs(ew - ed))
    iw, idp = (ridge, 0.12) if ew > ed else (0.12, ridge)
    rise = min(ew, ed) * lean * 1.5
    sheet_roof(b, s, ew, ed, high, iw, idp, rise, tint, detail, mat_, horns=False)
    return high + rise


def lesser_shrines(b, hard, shapes, ground, detail):
    """The sanctuaries of the elements and the smaller holy houses, each by its own photo or description."""
    south = 0.0
    black = ('metal', '#3a3c40')
    # Vasupura, of the earth: red wash, black roof, a row of prayer wheels under its eave.
    s, w, d = spot_of(shapes, 'vasupura', south + TURN)
    hall(b, hard, s, w - 0.6, d - 0.2, 3.7, detail, 'render', REDWASH, black, reach=1.0, trim='#8a1f19')
    if detail < 2:
        for side in (0, 2):
            q = s.turned(side)
            for i in range(14 if detail == 0 else 6):
                lathe(b, 'gilt', q.at(-3.0 + i * 6.0 / (13 if detail == 0 else 5), 0.75, d / 2 + 0.25), [(0.05, 0), (0.15, 0.06), (0.15, 0.6), (0.05, 0.66)], 6 if detail == 0 else 4, '#8f5a26')
            q.box(b, 'wood', 0, 1.5, d / 2 + 0.25, 6.6, 0.1, 0.34, TIMBER_DARK)
    # Agam Chhen, the secret god's house: two floors of red wash with latticed windows.
    s, w, d = spot_of(shapes, 'agam', south + TURN)
    top = hall(b, hard, s, w - 0.4, d, 6.2, detail, 'render', '#a8301f', black, storeys=2, reach=1.05, trim='#8a1f19')
    # Vayupura, of the air: a low stone shrine for the wind and the snakes.
    s, w, d = spot_of(shapes, 'vayupura', math.pi / 2 + TURN)
    hall(b, hard, s, w - 0.4, d - 0.2, 2.7, detail, 'stone', DARK_STONE, ('tiles', '#a8705c'), reach=0.55)
    # Agnipura, of fire: a lion-faced boulder in a small gilt-roofed shed.
    s, w, d = spot_of(shapes, 'agnipura', math.pi / 2, ground=max(ground(*p) for p in shapes['agnipura']) + 0.05)
    hall(b, hard, s, 2.9, 2.5, 2.6, detail, 'brick', '#ffffff', ('gilt', '#c79a3a'), reach=0.6, foot=-2.0)
    # Nagpura, of water: a stone in a sunken basin north of the stupa, with the snake's hood over it.
    x, z = -7361.5, -2772.8
    s = Spot(x, z, TURN + math.pi, TOP + 0.08)
    for k in range(4):
        s.turned(k).box(b, 'stone', 0, 0.3, 1.35, 3.0, 0.65, 0.3, DARK_STONE, skip=('bottom',))
    tray(b, 'dark', s, 1.25, 1.25, 0.12, '#1b2420')
    ball(b, 'stone', s.at(0, 0.2, 0), (0.5, 0.35, 0.4), BLACK_STONE, s.yaw, max(1, detail))
    if detail < 2:
        hood = [(-0.14, 0.1), (0.14, 0.1), (0.2, 0.7), (0.52, 1.05), (0.5, 1.45), (0.3, 1.5), (0.26, 1.68), (0.0, 1.8), (-0.26, 1.68), (-0.3, 1.5), (-0.5, 1.45), (-0.52, 1.05), (-0.2, 0.7)]
        plate(b, 'gilt', s, hood, -0.5, DEEP, back=True)
        plate(b, 'gilt', s, [(u * 0.75, 0.2 + h * 0.86) for u, h in hood], -0.47, GILT)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.3, 0, 3.0, 0.7, 3.0)
    # Gyanmala Bhajan hall by the head of the steps: salmon plaster, cream pilasters, sea-green shutters.
    s, w, d = spot_of(shapes, 'gyanmala', math.pi / 2 + TURN)
    cream, sea = '#e6d6ae', '#3f8f8c'
    hall(b, hard, s, w, d - 0.2, 6.3, detail, 'render', '#c9694a', ('metal', '#4a4d50'), storeys=2, frame=sea, shutters=sea, reach=0.95, trim=cream, screens=False)
    for side, q, half, out in sides(s, w / 2, (d - 0.2) / 2):
        for a in (-1, 1):
            q.box(b, 'render', a * (half - 0.15), 3.2, out + 0.04, 0.34, 6.2, 0.1, cream, skip=('back', 'top', 'bottom'))
    s.box(b, 'metal', 0, 8.6, 0, 0.9, 0.8, 0.9, '#5a5d60', skip=('bottom',))
    finial(b, s.at(0, 9.0, 0), 0.6, sides=6)
    if detail < 2:  # the green awning over the shop
        q = s.turned(3)
        plate(b, 'cloth', q, [(-d / 2, 2.55), (d / 2, 2.55), (d / 2, 3.05), (-d / 2, 3.05)], w / 2 + 0.12, '#4a7a58')
    # Param Bhairav and the small Karmaraja shrine, between the tower and the shops.
    s, w, d = spot_of(shapes, 'bhairav', math.pi + TURN)
    hall(b, hard, s, w - 0.3, d - 0.2, 4.6, detail, 'brick', '#ffffff', ('tiles', '#a8705c'), reach=0.8)
    s, w, d = spot_of(shapes, 'karma', math.pi + TURN)
    hall(b, hard, s, w - 0.2, d - 0.2, 3.2, detail, 'render', '#ecc76a', ('metal', '#7b2320'), reach=0.55, trim=MAROON, screens=False, frame=MAROON)


def shantipur(b, hard, shapes, ground, detail):
    """Shantipur, of the sky: the low whitewashed house, always shut, where Shantikar is said to sit; long tiled
    roof, a tall door between painted eyes."""
    ring = [tuple(p) for p in shapes['shantipur']]
    c, yaw, w, d = fit(ring, 0.0)
    level = max(ground(*p) for p in ring) - 0.6
    s = Spot(c[0], c[1], yaw, level)
    w, d, high = w - 1.6, d - 2.2, 4.6
    s.box(b, 'stone', 0, -3.0, 0, w + 1.4, 6.3, d + 1.6, DARK_STONE, skip=('bottom',))
    s.box(b, 'render', 0, high / 2 + 0.1, 0, w, high, d, LIME, skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, high / 2, 0, w, high, d)
        s.box(hard, 'collision', 0, -3.0, 0, w + 1.4, 6.3, d + 1.6)
    for side, q, half, out in sides(s, w / 2, d / 2):
        q.box(b, 'brick', 0, 0.55, out + 0.05, half * 2 + 0.1, 0.8, 0.1, '#ffffff', skip=('back',))
        q.box(b, 'wood', 0, high - 0.1, out + 0.08, half * 2 + 0.3, 0.26, 0.2, TIMBER)
        if side == 0:
            door(b, q, 0.2, out, 1.5, 2.3, detail)
            for a in (-1, 1):
                if detail < 2:
                    plate(b, 'paint', q, [(a * 1.7 - 0.5, 2.3), (a * 1.7, 2.1), (a * 1.7 + 0.5, 2.3), (a * 1.7, 2.6)], out + 0.03, '#f4f0e6')
                    disc_(b, 'paint', q, a * 1.7, 2.33, out + 0.04, 0.14, BLUE)
                window(b, q, a * 3.2, 1.7, out, 0.9, 1.1, detail)
        elif detail < 2:
            for u in (-0.5, 0.5):
                window(b, q, u * half, 1.7, out, 0.8, 1.0, 1)
    temples.roof(b, s, w / 2 + 1.2, d / 2 + 1.2, high + 0.05, abs(w - d) / 2 + 0.3 if w > d else 0.15, 0.15 if w > d else abs(w - d) / 2 + 0.3, 2.6, max(1, detail), tint='#b08e7c')
    finial(b, s.at(0, high + 2.6, 0), 0.7, sides=6)


# ---- houses ----------------------------------------------------------------------------------------------

BRICKS = ['#ffffff', '#efe2d8', '#e2d6cc', '#f6ddcc']


def house(b, hard, ring, ground, high, detail, seed, facing, kind='brick', shops=True, roof='terrace'):
    """One of the hilltop's houses, on the outline the map gives: floors of brick with timber windows, or plaster with
    painted ones; a shop below, and a terrace with tanks, a stair room and a rail, or a tiled roof."""
    ring = [tuple(p) for p in ring]
    c, yaw, w, d = fit(ring, facing)
    if math.dist(c, (-7354, -2756)) > 35:  # out on the slopes, never seen from close by
        detail = min(2, detail + 1)
    levels = [ground(*p) for p in ring] + [ground(*c)]
    front = Spot(c[0], c[1], yaw, 0).at(0, 0, d / 2 + 0.6)
    base = min(max(levels), ground(front[0], front[2]) + 0.9) + 0.12
    low = min(levels) - base - 0.6
    s = Spot(c[0], c[1], yaw, base)
    w, d = w - 0.1, d - 0.1
    mat, colour = {'brick': ('brick', BRICKS[seed % 4]), 'old': ('oldbrick', BRICKS[(seed + 1) % 4]), 'cream': ('render', '#ead9ae'), 'white': ('render', '#e8e4da'), 'rose': ('render', '#c98a78'), 'red': ('render', '#a83a28')}[kind]
    trim = '#ecd6ca' if mat != 'render' else ('#8a2a22' if kind == 'cream' else '#d9cbb0')
    storey = 2.75
    n = max(1, round(high / storey))
    storey = high / n
    s.box(b, mat, 0, (high + low) / 2, 0, w, high - low, d, colour, skip=('bottom', 'top'))
    if low < -1.0:
        s.box(b, 'stone', 0, (low - 0.1) / 2, 0, w + 0.24, -low - 0.1, d + 0.24, DARK_STONE, skip=('bottom',))
    if hard is not None:
        s.box(hard, 'collision', 0, (min(high, 8) + low) / 2, 0, w, min(high, 8) - low, d)
    timber = kind in ('brick', 'old', 'red')
    for side, q, half, out in sides(s, w / 2, d / 2):
        rank = 0 if side == 0 else 1
        level = min(2, detail + rank)
        for f in range(n):
            y = f * storey
            if f:
                q.box(b, mat, 0, y, out + 0.05, half * 2 + 0.14, 0.2, 0.12, trim, skip=('back',))
            m = max(1, int(half * 2 / 2.1))
            if f == 0 and side == 0 and shops:
                # An open shop: deep shade, a counter, what it hangs out, and a cloth over it.
                wide = half * 2 - 0.7
                q.box(b, 'dark', 0, 1.2, out + 0.02, wide, 2.1, 0.05, '#17120f', skip=('back',))
                q.box(b, 'wood', 0, 2.36, out + 0.1, wide + 0.4, 0.22, 0.22, TIMBER_DARK, skip=('back',))
                for i in range(m + 1):
                    q.box(b, 'wood', -wide / 2 + i * wide / m, 1.15, out + 0.1, 0.16, 2.3, 0.16, TIMBER, skip=('back', 'top', 'bottom'))
                if detail < 2:
                    for i in range(m):
                        if chance(seed, i, 2) < 0.8:
                            wares(b, Spot(*[q.at(-wide / 2 + (i + 0.5) * wide / m, 0, out + 0.45)[k] for k in (0, 2)], q.yaw, base), -0.05, min(1.5, wide / m - 0.25), max(1, detail), seed + i)
                    if chance(seed, 8) < 0.75:
                        shade = ('#3f6fa8', '#8a2f2c', '#4a7a58', '#c9a046')[seed % 4]
                        face = [q.at(-wide / 2, 2.35, out + 1.35), q.at(wide / 2, 2.35, out + 1.35), q.at(wide / 2, 2.85, out + 0.1), q.at(-wide / 2, 2.85, out + 0.1)]
                        b.face('cloth', face, shade)
                        plate(b, 'cloth', q, [(-wide / 2, 2.1), (wide / 2, 2.1), (wide / 2, 2.36), (-wide / 2, 2.36)], out + 1.35, shade)
                        plate(b, 'paint', q, [(-wide * 0.35, 2.88), (wide * 0.35, 2.88), (wide * 0.35, 3.32), (-wide * 0.35, 3.32)], out + 0.13, ('#1f3f6e', '#7a1f1c', '#e2d8bf')[seed % 3])
                continue
            for i in range(m):
                u = -half + (i + 0.5) * 2 * half / m
                if f == 0 and side == 0 and i == m // 2:
                    door(b, Spot(*[q.at(u, 0, 0)[k] for k in (0, 2)], q.yaw, base), 0.1, out, 1.0, 1.95, level)
                elif chance(seed, side * 7 + f, i) < 0.12:
                    continue
                elif timber:
                    window(b, q, u, y + 0.95, out, 0.85, storey * 0.44, level)
                else:
                    pane(b, q, u, y + 0.95, out, 1.0, storey * 0.44, ('#2f6f8a', '#e9e4d8', '#6e3a24')[seed % 3], level)
    if roof == 'terrace':
        tray(b, 'concrete', s, w / 2, d / 2, high, '#b9b2a6')
        for side, q, half, out in sides(s, w / 2, d / 2):
            q.box(b, mat, 0, high + 0.32, out - 0.08, half * 2 + 0.3, 0.75, 0.24, colour)
            q.box(b, 'concrete', 0, high + 0.74, out - 0.08, half * 2 + 0.4, 0.1, 0.34, '#cfc8bc')
        a = 1 if chance(seed, 3) < 0.5 else -1
        if w > 5.5 and d > 4.5:
            s.box(b, mat, a * (w / 2 - 1.4), high + 1.15, -d / 2 + 1.4, 2.3, 2.3, 2.3, colour, skip=('bottom',))
            s.box(b, 'metal', a * (w / 2 - 1.4), high + 2.38, -d / 2 + 1.4, 2.9, 0.08, 2.9, '#6b5a52')
            s.box(b, 'dark', a * (w / 2 - 1.4), high + 1.0, -d / 2 + 2.57, 0.8, 1.8, 0.04, '#3a2a20', skip=('back',))
        for i in range(1 + seed % 3):
            tank(b, *s.at(-a * (w / 2 - 1.1 - i * 1.25), high + 0.05, -d / 2 + 1.1), detail, '#1b1c1e' if chance(seed, i) < 0.7 else '#2a5fa0')
        if detail < 2:
            colours = ('#2f6fae', '#efece4', '#c2307a', '#d8c23a', '#b8242a')
            if seed % 2:  # washing on a line
                for i in range(6):
                    u = -w * 0.3 + i * w * 0.1
                    plate(b, 'cloth', s, [(u, high + 1.0), (u + w * 0.075, high + 1.0), (u + w * 0.075, high + 1.75), (u, high + 1.75)], d * 0.2, colours[(i + seed) % 5])
            else:  # pots along the parapet
                for i in range(4):
                    x, y, z = s.at(-w * 0.35 + i * w * 0.22, high + 0.79, d / 2 - 0.08)
                    lathe(b, 'render', (x, y, z), [(0.1, 0), (0.17, 0.26)], 6, '#b0603c')
                    b.blob('foliage', (x, y + 0.38, z), 0.2, '#33502a', seed=seed + i)
    else:
        temples.roof(b, s, w / 2 + 0.75, d / 2 + 0.75, high, max(0.15, (w - d) / 2), max(0.15, (d - w) / 2), min(w, d) * 0.36, max(1, detail), tint='#b08e7c', fringe='#7a2a22')
    return s, w, d, high


# (which house in the data, how high, wall, roof, which way its front looks, a shop below). Heights are estimates.
E_, S_, W_, N_ = math.pi / 2, 0.0, -math.pi / 2, math.pi
HOMES = [(0, 5.6, 'brick', 'terrace', E_, 0), (1, 3.4, 'white', 'terrace', N_, 0), (2, 8.2, 'brick', 'terrace', E_, 1), (3, 8.4, 'brick', 'tile', E_, 1), (4, 8.2, 'old', 'terrace', E_, 0), (5, 8.0, 'cream', 'terrace', E_, 0),
         (6, 4.6, 'brick', 'terrace', S_, 1), (7, 6.4, 'white', 'terrace', W_, 1), (8, 7.4, 'brick', 'tile', S_, 1), (9, 6.8, 'rose', 'terrace', S_, 1), (10, 8.6, 'brick', 'terrace', E_, 0), (11, 7.6, 'old', 'terrace', E_, 0),
         (12, 3.2, 'red', 'tile', N_, 1), (13, 5.8, 'brick', 'tile', N_, 1), (14, 8.4, 'brick', 'terrace', E_, 0), (15, 6.0, 'cream', 'terrace', E_, 0), (16, 5.4, 'old', 'terrace', E_, 0), (17, 9.6, 'brick', 'terrace', E_, 1),
         (18, 8.2, 'cream', 'terrace', E_, 1), (19, 9.0, 'brick', 'terrace', S_, 1), (20, 5.6, 'white', 'terrace', S_, 0), (21, 8.0, 'brick', 'tile', S_, 1), (22, 3.4, 'brick', 'tile', S_, 1), (23, 6.2, 'brick', 'terrace', W_, 1), (24, 4.4, 'red', 'tile', E_, 1)]


def houses(b, hard, shapes, ground, detail):
    for n, high, kind, roof, facing, shop in HOMES:
        house(b, hard, shapes['houses'][n], ground, high, detail, n + 3, facing, kind, bool(shop), roof)
    # The long low block of shops with its terrace, in front of Karmaraja.
    house(b, hard, shapes['market'], ground, 4.4, detail, 8, S_, 'old', True, 'terrace')
    # Dev Dharma Mahavihar: three floors of dark brick, long windows, behind the Harati temple.
    s, w, d, high = house(b, hard, shapes['devdharma'], ground, 8.4, detail, 16, E_, 'brick', False, 'terrace')
    s.box(b, 'gilt', 0, high + 0.75, d / 2 - 0.05, 2.2, 0.5, 0.16, GILT)
    if detail < 2:
        wheel(b, s, 0, high + 0.95, d / 2 - 0.05, 0.75, detail)
    # The museum: one long floor over a stone base, brick arcade and a low tiled roof.
    ring = [tuple(p) for p in shapes['museum']]
    c, yaw, w, d = fit(ring, E_)
    level = TOP + 0.08
    s = Spot(c[0], c[1], yaw, level)
    low = min(ground(*p) for p in ring) - level - 0.6
    s.box(b, 'stone', 0, low / 2, 0, w + 0.5, -low, d + 0.5, DARK_STONE, skip=('bottom',))
    hall(b, hard, s, w - 0.4, d - 0.4, 3.9, detail, 'brick', '#f2ddd0', ('tiles', '#a8705c'), reach=0.95, trim='#ecd6ca')
    # Dipankar Buddha, Avalokiteshvara and Yogamvar: low shrines on the western and northern slopes.
    for name, facing, high in (('dipankar', E_, 3.4), ('avalokiteshvara', E_, 3.2), ('avalokiteshvara2', S_, 3.2), ('yogamvar', E_, 3.0)):
        ring = [tuple(p) for p in shapes[name]]
        c, yaw, w, d = fit(ring, facing)
        levels = [ground(*p) for p in ring]
        s = Spot(c[0], c[1], yaw, max(levels) + 0.1)
        s.box(b, 'stone', 0, (min(levels) - max(levels) - 0.8) / 2, 0, w + 0.4, max(levels) - min(levels) + 0.8, d + 0.4, DARK_STONE, skip=('bottom',))
        hall(b, hard, s, w - 0.3, d - 0.3, high, detail, 'render' if name != 'yogamvar' else 'brick', '#a8301f' if name == 'dipankar' else ('#ecd9a0' if name != 'yogamvar' else '#ffffff'), ('gilt', '#c79a3a') if name == 'dipankar' else ('metal', '#5b3f3a'), reach=0.7, trim=MAROON)


# ---- chaityas ----------------------------------------------------------------------------------------------

def chaitya(b, hard, x, z, y, kind, k, yaw, detail, seed=0):
    """One of the votive shrines, of five sorts: a Licchavi stone with niches, a tall one of four Buddhas, a low
    plain dome, a whitewashed one with a yellow top, and a tiered white one full of arches."""
    s = Spot(x, z, yaw, y)
    n = (12, 7, 5)[detail]
    tone = ('#6a655e', '#57534e', '#7b756c', '#8f887c', '#625d57')[seed % 5]
    if kind >= 3:
        tone = LIME
    mat = 'render' if kind >= 3 else 'stone'
    at = lambda h: s.at(0, h * k, 0)
    def cube(w, h0, h1, colour=tone, lip=True):
        s.box(b, mat, 0, (h0 + h1) / 2 * k, 0, w * k, (h1 - h0) * k, w * k, colour, skip=('bottom',) if h0 > 0.05 or detail else ())
        if lip and detail == 0:
            slope(b, mat, s, (w / 2 * k, w / 2 * k), (h1 - 0.02) * k, ((w / 2 + 0.07) * k, (w / 2 + 0.07) * k), (h1 + 0.06) * k, colour)
            tray(b, mat, s, (w / 2 + 0.07) * k, (w / 2 + 0.07) * k, (h1 + 0.06) * k, colour)
    def niches(w, h, tall, wide, gilt=False):
        if detail:
            return
        for side in range(4):
            q = s.turned(side)
            r = wide / 2
            pts = [(-r, h), (r, h), (r, h + tall * 0.65), (r * 0.6, h + tall * 0.9), (0, h + tall), (-r * 0.6, h + tall * 0.9), (-r, h + tall * 0.65)]
            plate(b, 'dark', q, [(u * k, v * k) for u, v in pts], (w / 2 + 0.012) * k, '#3a342e')
            fig = '#d9a441' if gilt and side == 0 else tone
            plate(b, mat, q, [(u * k, (h + v * tall) * k) for u, v in ((-r * 0.7, 0), (r * 0.7, 0), (r * 0.35, 0.3), (r * 0.3, 0.6), (0, 0.8), (-r * 0.3, 0.6), (-r * 0.35, 0.3))], (w / 2 + 0.03) * k, fig)
    def spire_(h, r, rings, colour, mat_=mat):
        if detail:
            lathe(b, mat_, at(h), [(r * k, 0), (r * 0.3 * k, rings * 0.13 * k)], n, colour)
        else:
            pts = []
            for i in range(rings):
                q = r * (1 - 0.72 * i / rings)
                pts += [(q * k, i * 0.13 * k), (q * 0.92 * k, (i * 0.13 + 0.1) * k)]
            lathe(b, mat_, at(h), pts, 6, colour)
        top = h + rings * 0.13
        lathe(b, mat_, at(top - 0.03), [(r * 0.4 * k, 0), (r * 0.5 * k, 0.08 * k), (0.05 * k, 0.16 * k), (0.07 * k, 0.26 * k), (0.01, 0.45 * k)], 6 if detail == 0 else 4, colour)
    reach = 1.0
    if kind == 0:
        cube(2.0, -0.4, 0.32); cube(1.6, 0.32, 0.58); cube(1.1, 0.58, 1.45); cube(1.35, 1.45, 1.6, lip=False)
        niches(1.1, 0.68, 0.7, 0.55, seed % 3 == 0)
        lathe(b, mat, at(1.6), [(0.6 * k, 0), (0.68 * k, 0.12 * k), (0.62 * k, 0.42 * k), (0.34 * k, 0.66 * k)], n, tone)
        cube(0.42, 2.2, 2.45, lip=False)
        spire_(2.45, 0.3, 7, tone)
    elif kind == 1:
        cube(2.1, -0.4, 0.4); cube(1.7, 0.4, 0.72); cube(1.35, 0.72, 0.98); cube(0.92, 0.98, 2.1); cube(1.15, 2.1, 2.28, lip=False); cube(0.7, 2.28, 2.95); cube(0.86, 2.95, 3.06, lip=False)
        niches(0.92, 1.05, 0.95, 0.5); niches(0.7, 2.34, 0.55, 0.36)
        lathe(b, mat, at(3.06), [(0.4 * k, 0), (0.44 * k, 0.1 * k), (0.36 * k, 0.32 * k), (0.16 * k, 0.45 * k)], n, tone)
        spire_(3.48, 0.2, 6, tone)
    elif kind == 2:
        cube(1.9, -0.4, 0.3); cube(1.5, 0.3, 0.52)
        lathe(b, mat, at(0.52), [(0.66 * k, 0), (0.72 * k, 0.1 * k), (0.72 * k, 0.45 * k), (0.56 * k, 0.8 * k), (0.25 * k, 0.98 * k)], n, tone)
        cube(0.4, 1.48, 1.74, lip=False)
        spire_(1.74, 0.27, 6, tone)
        if detail == 0:
            for q in (s.turned(i) for i in range(4)):
                q.box(b, mat, 0, 0.85 * k, 0.72 * k, 0.42 * k, 0.62 * k, 0.14 * k, tone, skip=('back', 'bottom'))
    elif kind == 3:
        cube(2.3, -0.4, 0.55, '#cfc8ba'); cube(1.85, 0.55, 0.85); cube(1.5, 0.85, 1.12)
        lathe(b, mat, at(1.12), [(0.62 * k, 0), (0.78 * k, 0.35 * k), (0.84 * k, 0.75 * k), (0.62 * k, 1.05 * k), (0.28 * k, 1.16 * k)], n, LIME)
        cube(0.42, 2.25, 2.55, lip=False)
        spire_(2.55, 0.3, 9, '#e2ae2e', 'gilt' if seed % 2 else 'render')
    else:
        h, w = -0.4, 2.7
        for i in range(5):
            tall = 1.05 if i else 1.5
            cube(w, h, h + tall)
            niches(w, h + tall * 0.3 + (0.35 if i == 0 else 0), 0.5, 0.42)
            if detail == 0:
                s.box(b, mat, 0, (h + tall + 0.02) * k, 0, (w + 0.34) * k, 0.12 * k, (w + 0.34) * k, CREAM)
            h += tall
            w *= 0.82
        lathe(b, mat, at(h), [(0.55 * k, 0), (0.6 * k, 0.2 * k), (0.4 * k, 0.55 * k), (0.15 * k, 0.65 * k)], n, LIME)
        spire_(h + 0.62, 0.3, 6, GILT, 'gilt')
        reach = 1.35
    if hard is not None:
        s.box(hard, 'collision', 0, 1.0 * k, 0, reach * 1.7 * k, 2.6 * k, reach * 1.7 * k)


def field(b, hard, shapes, ground, detail, keep, paths, poles):
    """The votive shrines: a crescent of them north and west of the stupa, more round its path, a few by the towers."""
    cx, cz = middle([tuple(p) for p in shapes['cube']])
    rings = [moved([tuple(p) for p in r], 1.6) for r in [shapes[k] for k in ('harati', 'devdharma', 'karmaraja', 'museum', 'agam', 'vasupura', 'vayupura', 'gyanmala', 'bhairav', 'drukpa', 'karma', 'market')] + shapes['houses']]
    placed = [(p, 0.3) for p in poles]
    def free(p, r):
        d = math.dist(p, (cx, cz))
        if d < 17.6 + r or not keep(p):
            return False
        a = math.atan2(p[0] - cx, p[1] - cz) - TURN
        # The four ways in to the great shrines stay open, and the head of the steps wide.
        off = lambda t: abs((a - t + math.pi) % math.tau - math.pi) * d
        if min(off(k * math.pi / 2) for k in range(4)) < 2.4 or off(math.pi / 2) < 6:
            return False
        if any(inside(p, q) for q in rings) or any(math.dist(p, o) < 1.35 * (r + q) for o, q in placed):
            return False
        return all(min(seg_distance(p, a_, c) for a_, c in zip(line, line[1:])) > 1.6 + r for line in paths) and all(math.dist(p, t) > 6 + r for t in ((-7335.6, -2761.8), (-7345.1, -2736.7)))
    count = 0
    # Close to each other, in loose rows that follow the round path.
    for row, (radius, gap) in enumerate(((18.9, 3.1), (22.4, 3.4), (26.0, 3.6), (29.8, 3.9), (33.6, 4.2))):
        m = int(math.tau * radius / gap)
        for i in range(m):
            a = (i + 0.5 * (row % 2)) / m * math.tau
            x, z = cx + radius * math.sin(a), cz + radius * math.cos(a)
            north = math.cos(a - math.radians(205)) > 0.05  # thick on the north and west, thin towards the view
            if chance(row, i, 1) > (0.8 if north else 0.34):
                continue
            k = 0.72 + 0.5 * chance(i, row, 2)
            p = (x + (chance(i, row, 3) - 0.5) * 0.7, z + (chance(i, row, 4) - 0.5) * 0.7)
            if not free(p, k):
                continue
            q = chance(i, row, 5)
            kind = 0 if q < 0.36 else 1 if q < 0.62 else 2 if q < 0.84 else 3
            placed.append((p, k))
            chaitya(b, hard, p[0], p[1], TOP + 0.08, kind, k, TURN, detail, count)
            count += 1
    # The three that stand out: the tall white one of the photos, the red one before Dev Dharma, the yellow-topped one.
    for x, z, kind, k in ((-7340.6, -2776.6, 4, 1.0), (-7376.1, -2789.4, 3, 1.35), (-7333.2, -2739.6, 3, 1.15)):
        if all(math.dist((x, z), o) > 1.4 + r for o, r in placed):
            chaitya(b, hard, x, z, TOP + 0.08, kind, k, TURN, detail, 1)
    s = Spot(-7366.9, -2776.1, TURN, TOP + 0.08)
    for w, y0, y1 in ((3.6, -0.4, 0.5), (3.0, 0.5, 0.95), (2.5, 0.95, 1.35), (1.9, 1.35, 2.3), (2.3, 2.3, 2.5)):
        s.box(b, 'render', 0, (y0 + y1) / 2, 0, w, y1 - y0, w, REDWASH, skip=('bottom',))
    if detail < 2:
        for k in range(4):
            plate(b, 'dark', s.turned(k), [(-0.35, 1.45), (0.35, 1.45), (0.35, 1.9), (0, 2.2), (-0.35, 1.9)], 0.97, '#2a1512')
            ball(b, 'gilt', s.turned(k).at(0, 1.7, 0.98), (0.18, 0.24, 0.06), GILT, s.turned(k).yaw, 1)
    lathe(b, 'render', s.at(0, 2.5, 0), [(0.95, 0), (1.05, 0.25), (0.95, 0.75), (0.5, 1.15)], (16, 9, 6)[detail], REDWASH)
    s.box(b, 'render', 0, 3.85, 0, 0.7, 0.45, 0.7, '#8a1f19')
    lathe(b, 'gilt', s.at(0, 4.05, 0), [(0.42, 0), (0.15, 1.0), (0.24, 1.1), (0.05, 1.35), (0.01, 1.7)], 8, GILT)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.5, 0, 3.4, 3.4, 3.4)
    return count


# ---- the head of the steps ------------------------------------------------------------------------------------

def vajra(b, hard, shapes, detail):
    """The great gilt thunderbolt (King Pratap Malla) on its drum, the twelve beasts of the years in relief round it,
    between two lions."""
    c, yaw, _, _ = fit([tuple(p) for p in shapes['dorje']], math.pi / 2)
    s = Spot(c[0], c[1] + 0.6, math.pi / 2 + TURN, TOP + 0.08)
    n = (28, 14, 8)[detail]
    s.box(b, 'stone', 0, 0.2, 0, 4.0, 0.6, 4.0, STONE, skip=('bottom',))
    lathe(b, 'stone', s.at(0, 0.45, 0), [(1.62, 0), (1.62, 0.14), (1.45, 0.2)], n, DARK_STONE)
    lathe(b, 'paint', s.at(0, 0.45, 0), [(1.42, 0.18), (1.42, 0.92)], n, '#6d8aa0')
    lathe(b, 'stone', s.at(0, 0.45, 0), [(1.42, 0.92), (1.6, 1.0), (1.66, 1.12), (1.5, 1.24), (1.62, 1.34), (1.55, 1.46), (0.01, 1.5)], n, '#b39a78')
    if detail == 0:
        for k in range(12):
            q = Spot(s.x, s.z, k * math.tau / 12, s.base)
            hue = ('#e8e2d4', '#a8713f', '#d9b27c', '#6f5a48')[k % 4]
            ball(b, 'paint', q.at(0, 1.02, 1.44), (0.2, 0.12, 0.05), hue, q.yaw, 1)
            ball(b, 'paint', q.at(0.2, 1.14, 1.42), (0.08, 0.08, 0.05), hue, q.yaw, 2)
            for a in (-0.12, 0.1):
                q.box(b, 'paint', a, 0.86, 1.43, 0.05, 0.2, 0.05, hue)
            q.box(b, 'paint', 0.36, 1.0, 1.4, 0.05, 0.4, 0.03, GREEN)
    # Bound with prongs at either end, lying across the way up.
    y = 2.75
    ball(b, 'gilt', s.at(0, y, 0), (0.5, 0.5, 0.5), GILT, s.yaw, detail)
    for a in (-1, 1):
        lathe_x(b, s, y, a, [(0.36, 0.3), (0.56, 0.42), (0.56, 0.54), (0.42, 0.62), (0.72, 0.9), (0.66, 1.05), (0.45, 1.15)], (12, 7, 5)[detail])
        m = (7, 4, 2)[detail]
        for k in range(5):
            t = k * math.tau / 4
            swell = 0.0 if k == 4 else 0.62
            path = [(1.0 + 1.25 * i / m, 0.22 * (swell > 0) + swell * math.sin(math.pi * (i / m) ** 0.8) ** 0.8 * (1 if i < m else 0)) for i in range(m + 1)]
            path[-1] = (2.42, 0.0)
            for (x0, r0), (x1, r1) in zip(path, path[1:]):
                p = lambda x, r: s.at(a * x, y + r * math.sin(t), r * math.cos(t))
                limb(b, 'gilt', p(x0, r0), p(x1, r1), 0.17 if swell else 0.13, 0.16 if x1 < 2.2 else 0.07, GILT if k % 2 else '#c4923a', 6 if detail == 0 else 4)
    for u in (-1.25, 1.25):  # the blocks it rests on
        s.box(b, 'stone', u * 0.75, 2.12, 0, 0.3, 0.5, 0.5, DARK_STONE)
    for a in (-1, 1):
        block(b, s, a * 2.9, -0.1, 1.2, 1.2, 0.6, 1.6, colour=STONE)
        guardian(b, s, a * 2.9, 0.5, 1.2, 1.1, detail, '#e6dfd0')
        if hard is not None:
            s.box(hard, 'collision', a * 2.9, 0.9, 1.2, 1.0, 2.0, 1.4)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.3, 0, 3.8, 2.8, 3.4)


def lathe_x(b, s, y, a, profile, sides_):
    """A turned shape lying along the front: (radius, how far out from the middle), `a` the side it runs to."""
    ring = lambda r, x: [s.at(a * x, y + r * math.sin(k * math.tau / sides_), r * math.cos(k * math.tau / sides_)) for k in range(sides_)]
    for (r0, x0), (r1, x1) in zip(profile, profile[1:]):
        low, high = ring(r0, x0), ring(r1, x1)
        for k in range(sides_):
            j = (k + 1) % sides_
            q = [low[k], high[k], high[j], low[j]]
            b.face('gilt', q if a < 0 else q[::-1], GILT)


def booth(b, hard, ground, detail):
    """The ticket counter at the head of the steps."""
    x, z = -7322.6, -2743.6
    s = Spot(x, z, math.pi + TURN * 0.5, TOP + 0.06)
    s.box(b, 'render', 0, 1.25, 0, 2.6, 2.8, 2.0, '#e4d8ba', skip=('bottom',))
    s.box(b, 'dark', 0, 1.5, 1.02, 1.6, 0.9, 0.04, '#20262c', skip=('back',))
    s.box(b, 'wood', 0, 1.0, 1.15, 1.9, 0.08, 0.4, TIMBER)
    s.box(b, 'paint', 0, 2.3, 1.03, 2.2, 0.42, 0.05, '#17426e', skip=('back',))
    for i, a in enumerate((-0.7, -0.2, 0.3, 0.75)):
        s.box(b, 'paint', a, 2.3, 1.06, 0.36, 0.14, 0.02, '#f0ece0', skip=('back',))
    sheet_roof(b, s, 1.75, 1.45, 2.65, 0.6, 0.1, 0.6, '#8a3a2c', detail, 'metal', horns=False)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.3, 0, 2.6, 2.6, 2.0)


def brink(b, hard, shapes, ground, detail):
    """The curved wall that holds the south-east corner, and its white rail over the valley."""
    line = [tuple(p) for p in shapes['parapet']]
    level = TOP + 0.05
    pts = [p for p, _ in along(line, 2.0 if detail == 0 else 4.0)] + [line[-1]]
    for i, (a, c) in enumerate(zip(pts, pts[1:])):
        length = math.dist(a, c)
        if length < 0.1:
            continue
        s = Spot((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, math.atan2(-(c[1] - a[1]), c[0] - a[0]), level)
        low = min(ground(*a), ground(*c)) - level - 0.8
        s.box(b, 'stone', 0, (low + 0.25) / 2, 0, length + 0.12, 0.25 - low, 0.6, '#b5ada0' if i % 3 else DARK_STONE, skip=('bottom',))
        s.box(b, 'render', 0, 0.32, 0, length + 0.12, 0.16, 0.72, LIME)
        if detail < 2:
            s.box(b, 'render', -length / 2, 0.85, 0, 0.17, 0.95, 0.17, LIME, skip=('bottom',))
            for h in (0.75, 1.28):
                s.box(b, 'render', 0, h, 0, length, 0.1, 0.12, LIME)
        else:
            s.box(b, 'render', 0, 0.9, 0, length, 0.7, 0.08, LIME)
        if hard is not None:
            s.box(hard, 'collision', 0, 0.4, 0, length + 0.1, 2.0, 0.5)


# ---- the stairways -----------------------------------------------------------------------------------------------

def profile(line, half, ground, every=0.5):
    """Level samples down a line of steps, never under the hillside: (point, side vector, height)."""
    raw = [p for p, _ in along(line, every)] + [tuple(line[-1])]
    n = len(raw)
    out = []
    for i, p in enumerate(raw):
        a, c = raw[max(0, i - 3)], raw[min(n - 1, i + 3)]
        d = math.dist(a, c) or 1
        out.append((p, (-(c[1] - a[1]) / d, (c[0] - a[0]) / d)))
    high = [max(ground(p[0] + v[0] * half * k, p[1] + v[1] * half * k) for k in (-1, -0.5, 0, 0.5, 1)) + 0.08 for p, v in out]
    soft = [sum(high[max(0, i - 4):i + 5]) / len(high[max(0, i - 4):i + 5]) for i in range(n)]
    return [(p, v, max(a, c)) for (p, v), a, c in zip(out, high, soft)]


def steps(b, hard, line, half, ground, roads, detail, rail=True, rise=0.165, court=0.0):
    """A flight on the hillside: a stone tread for every 16 cm it climbs, kerbs, and steel rails down the middle and
    both sides. Walked on as a slope."""
    run = profile(line, half, ground)
    open_ = [min(clearance((p[0] + v[0] * half * k, p[1] + v[1] * half * k), roads) for k in (-1, 0, 1)) > 0.7 for p, v, _ in run]
    step = rise * (1, 3, 6)[detail]
    at = lambda i, k, y: (run[i][0][0] + run[i][1][0] * k, y, run[i][0][1] + run[i][1][1] * k)
    q = [math.ceil(y / step - 1e-6) * step for _, _, y in run]
    i, last = 0, None
    while i < len(run) - 1:
        j = i + 1
        while j < len(run) - 1 and q[j] == q[i] and j - i < 5:
            j += 1
        if open_[i] and open_[j]:
            tone = (STONE, '#bdb5a7', '#d6cebf', '#b0a89b')[int(chance(i, half) * 4)]
            top = [at(i, half, q[i]), at(j, half, q[i]), at(j, -half, q[i]), at(i, -half, q[i])]
            up = (top[1][0] - top[0][0]) * (top[2][2] - top[0][2]) - (top[1][2] - top[0][2]) * (top[2][0] - top[0][0])
            b.face('slabs' if half > 2 else 'stone', top[::-1] if up > 0 else top, tone, uv=[(half * a / 1.6, i * 0.5 / 1.6 + e) for a, e in (((-1, 0), (-1, 0.5), (1, 0.5), (1, 0)) if up > 0 else ((1, 0), (1, 0.5), (-1, 0.5), (-1, 0)))])
            if last is not None and abs(last - q[i]) > 1e-6:
                lo, hi, away = min(last, q[i]), max(last, q[i]), q[i] > last
                face = [at(i, -half, lo), at(i, half, lo), at(i, half, hi), at(i, -half, hi)]
                b.face('stone', face if away else face[::-1], DARK_STONE)
            if hard is not None:
                w = half + 0.35
                for m in range(i, j):
                    y0, y1 = run[m][2] + 0.07, run[m + 1][2] + 0.07
                    hard.face('collision', [at(m, w, y0), at(m + 1, w, y1), at(m + 1, -w, y1), at(m, -w, y0)])
            last = q[i]
        else:
            last = None
        i = j
    # The kerbs, that run up with the flight and go down into the hill.
    hop = (4, 6, 12)[detail]
    keys = list(range(0, len(run) - 1, hop)) + [len(run) - 1]
    for m, e in zip(keys, keys[1:]):
        if not (open_[m] and open_[e]) or m * 0.5 < court:
            continue
        for side in (-1, 1):
            a, c = side * half, side * (half + 0.4)
            y0, y1 = run[m][2] + 0.3, run[e][2] + 0.3
            low0, low1 = ground(*[at(m, c, 0)[t] for t in (0, 2)]) - 0.5, ground(*[at(e, c, 0)[t] for t in (0, 2)]) - 0.5
            for f in ([at(m, a, y0), at(e, a, y1), at(e, c, y1), at(m, c, y0)], [at(m, c, low0), at(m, c, y0), at(e, c, y1), at(e, c, low1)], [at(m, a, y0 - 0.7), at(e, a, y1 - 0.7), at(e, a, y1), at(m, a, y0)]):
                b.face('stone', f[::-1] if side > 0 else f, '#d3cbbc' if m % 3 else '#bfb7a8')
    if detail == 2 or not rail:
        return run
    hop = 8 if detail == 0 else 16
    keys = [k for k in range(0, len(run), hop)]
    for m, e in zip(keys, keys[1:]):
        if not (open_[m] and open_[e]) or m * 0.5 < court:
            continue
        for k in ((-half - 0.2, -0.13, 0.13, half + 0.2) if half > 2 else (half + 0.2,)):
            if abs(k) < 1 and int(m / hop) % 9 == 0:  # gaps to cross over by
                continue
            for h in (1.0, 0.55) if detail == 0 and abs(k) > 1 else (1.0,):
                beam(b, 'metal', at(m, k, run[m][2] + h), at(e, k, run[e][2] + h), 0.055, STEEL)
            p = at(m, k, run[m][2])
            b.box('metal', (p[0], p[1] + 0.5, p[2]), (0.055, 1.1, 0.055), STEEL, skip=('top', 'bottom'))
    return run


def garuda(b, s, u, y, v, k, detail):
    """A painted Garuda squatting before his spread wings."""
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    size = lambda *q: tuple(p * k for p in q)
    n = 10 if detail == 0 else 6
    for r, out, colour in ((1.0, -0.3, '#2f6a66'), (0.84, -0.27, '#d0a03a'), (0.72, -0.24, '#3f7f8c')):
        b.face('paint', [at(0.92 * r * math.cos(t * math.pi / n), 0.75 + 1.05 * r * math.sin(t * math.pi / n), out) for t in range(n + 1)] + [at(-0.92 * r, 0, out), at(0.92 * r, 0, out)], colour)
    b.face('stone', [at(0.95 * math.cos(math.pi - t * math.pi / n), 0.75 + 1.08 * math.sin(math.pi - t * math.pi / n), -0.34) for t in range(n + 1)] + [at(0.95, 0, -0.34), at(-0.95, 0, -0.34)], DARK_STONE)
    ball(b, 'paint', at(0, 0.7, -0.02), size(0.42, 0.5, 0.32), '#a5452c', s.yaw, detail)
    ball(b, 'paint', at(0, 1.35, 0.04), size(0.28, 0.28, 0.27), '#b5603a', s.yaw, detail)
    if detail == 2:
        return
    limb(b, 'paint', at(0, 1.34, 0.25), at(0, 1.2, 0.46), 0.1 * k, 0.02 * k, '#e0b23a', 5)
    lathe(b, 'paint', at(0, 1.52, 0), [(0.28 * k, 0), (0.3 * k, 0.1 * k), (0.12 * k, 0.3 * k), (0.01, 0.42 * k)], 6, '#2f6a66')
    for a in (-1, 1):
        ball(b, 'paint', at(a * 0.12, 1.42, 0.26), size(0.06, 0.06, 0.04), '#f2ece0', s.yaw, 2)
        limb(b, 'paint', at(a * 0.35, 1.0, 0.05), at(a * 0.62, 1.35, 0.12), 0.12 * k, 0.09 * k, '#a5452c', 5)
        limb(b, 'paint', at(a * 0.25, 0.45, 0.1), at(a * 0.42, 0.05, 0.34), 0.17 * k, 0.1 * k, '#d0a03a', 5)


def peacock(b, s, u, y, v, k, detail):
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    size = lambda *q: tuple(p * k for p in q)
    n = 12 if detail == 0 else 6
    for r, out, colour in ((1.0, -0.3, '#1f6a5a'), (0.8, -0.26, '#2456a6'), (0.6, -0.22, '#2f8a5a')):
        b.face('paint', [at(1.0 * r * math.cos(t * math.pi / n), 0.35 + 1.4 * r * math.sin(t * math.pi / n), out) for t in range(n + 1)], colour)
    b.face('stone', [at(-1.0 * math.cos(t * math.pi / n), 0.35 + 1.4 * math.sin(t * math.pi / n), -0.34) for t in range(n + 1)], DARK_STONE)
    if detail == 0:
        for t in range(1, 10):
            a = t * math.pi / 10
            b.face('paint', [at(0.88 * math.cos(a) + 0.07 * math.cos(q * math.tau / 6), 0.35 + 1.22 * math.sin(a) + 0.07 * math.sin(q * math.tau / 6), -0.24) for q in range(6)], '#e0b23a')
    ball(b, 'paint', at(0, 0.6, 0.0), size(0.27, 0.34, 0.4), '#2456a6', s.yaw, detail)
    limb(b, 'paint', at(0, 0.75, 0.22), at(0, 1.3, 0.32), 0.14 * k, 0.08 * k, '#2456a6')
    ball(b, 'paint', at(0, 1.38, 0.36), size(0.1, 0.1, 0.14), '#2456a6', s.yaw, 1)
    for a in (-1, 1):
        limb(b, 'paint', at(a * 0.12, 0.35, 0.05), at(a * 0.12, 0, 0.08), 0.05 * k, 0.04 * k, RED, 4)


def horse(b, s, u, y, v, k, detail, colour='#e2dccd'):
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    size = lambda *q: tuple(p * k for p in q)
    ball(b, 'paint', at(0, 0.95, -0.1), size(0.29, 0.31, 0.62), colour, s.yaw, detail)
    limb(b, 'paint', at(0, 1.05, 0.38), at(0, 1.6, 0.72), 0.23 * k, 0.15 * k, colour)
    ball(b, 'paint', at(0, 1.62, 0.88), size(0.13, 0.15, 0.3), colour, s.yaw, detail, 0.5)
    for a in (-0.17, 0.17):
        for c in (-0.5, 0.34):
            limb(b, 'paint', at(a, 0.8, c), at(a, 0, c), 0.11 * k, 0.07 * k, colour, 5 if detail == 0 else 4)
    if detail < 2:
        ball(b, 'paint', at(0, 1.18, -0.1), size(0.31, 0.12, 0.3), RED, s.yaw, 1)
        limb(b, 'paint', at(0, 1.3, 0.4), at(0, 1.78, 0.66), 0.08 * k, 0.07 * k, '#6b4a38', 4)
        limb(b, 'paint', at(0, 1.05, -0.65), at(0, 0.4, -0.85), 0.08 * k, 0.03 * k, '#6b4a38', 4)


def guardian(b, s, u, y, v, k, detail, colour='#cfc9ba'):
    """A seated lion of painted stone, with a curled mane and an open mouth."""
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    size = lambda *q: tuple(p * k for p in q)
    ball(b, 'paint', at(0, 0.5, -0.28), size(0.36, 0.48, 0.42), colour, s.yaw, detail)
    ball(b, 'paint', at(0, 0.95, 0.06), size(0.33, 0.55, 0.3), colour, s.yaw, detail, -0.3)
    ball(b, 'paint', at(0, 1.6, 0.12), size(0.4, 0.42, 0.26), '#8e3a2a' if colour != '#cfc9ba' else '#8f9a86', s.yaw, detail)
    ball(b, 'paint', at(0, 1.3, 0.02), size(0.36, 0.4, 0.26), '#8e3a2a' if colour != '#cfc9ba' else '#8f9a86', s.yaw, detail)
    ball(b, 'paint', at(0, 1.62, 0.3), size(0.27, 0.28, 0.22), colour, s.yaw, detail)
    for a in (-1, 1):
        limb(b, 'paint', at(a * 0.21, 1.0, 0.2), at(a * 0.23, 0, 0.36), 0.17 * k, 0.12 * k, colour, 7 if detail == 0 else 4)
        if detail < 2:
            ball(b, 'paint', at(a * 0.23, 0.07, 0.45), size(0.15, 0.1, 0.19), colour, s.yaw, detail)
        if detail < 2:
            ball(b, 'paint', at(a * 0.31, 0.24, -0.1), size(0.15, 0.27, 0.43), colour, s.yaw, detail)
            ball(b, 'paint', at(a * 0.11, 1.72, 0.49), size(0.06, 0.06, 0.03), '#f5f1e6', s.yaw, 2)
            ball(b, 'paint', at(a * 0.11, 1.72, 0.515), size(0.03, 0.03, 0.02), '#15131a', s.yaw, 2)
            limb(b, 'paint', at(a * 0.2, 1.88, 0.15), at(a * 0.27, 2.08, 0.1), 0.09 * k, 0.02 * k, colour, 4)
    if detail < 2:
        ball(b, 'paint', at(0, 1.56, 0.5), size(0.17, 0.09, 0.12), colour, s.yaw, 1)
        ball(b, 'paint', at(0, 1.62, 0.6), size(0.06, 0.04, 0.03), '#7a2a22', s.yaw, 2)
        ball(b, 'paint', at(0, 1.45, 0.48), size(0.16, 0.07, 0.09), '#8a1f1c', s.yaw, 1)
        for a in (-0.09, -0.03, 0.03, 0.09):
            b.face('paint', [at(a - 0.025, 1.51, 0.575), at(a, 1.45, 0.575), at(a + 0.025, 1.51, 0.575)], '#f5f1e6')
        ball(b, 'paint', at(0, 1.36, 0.42), size(0.15, 0.05, 0.12), colour, s.yaw, 1)
        lathe(b, 'gilt', at(0, 1.08, 0.06), [(0.33 * k, 0), (0.36 * k, 0.05 * k), (0.31 * k, 0.1 * k)], 10, GILT)
        limb(b, 'paint', at(0, 0.2, -0.65), at(0.05, 0.95, -0.72), 0.06 * k, 0.1 * k, '#8e3a2a', 6)


def on_run(run, d):
    """The place so many metres up a flight: middle, side vector, height, and the heading that looks down it."""
    p, v, y = run[min(len(run) - 1, int(d / 0.5))]
    return p, v, y, math.atan2(-v[1], v[0])  # `v` is a quarter turn from the way up


def great_buddha(b, hard, x, z, yaw, ground, detail, k=1.0, shield='#3f6fa8'):
    """One of the painted Buddhas by the steps, on a red throne with elephants and lotus petals before a blue shield."""
    s = Spot(x, z, yaw, max(ground(x, z), ground(*[Spot(x, z, yaw, 0).at(0, 0, 1.2)[i] for i in (0, 2)])) + 0.05)
    low = min(ground(*[Spot(x, z, yaw, 0).at(a, 0, c)[i] for i in (0, 2)]) for a in (-2.4, 2.4) for c in (-1.6, 2.0)) - s.base - 0.4
    s.box(b, 'stone', 0, (low + 0.35) / 2, 0.2, 4.9 * k, 0.35 - low, 3.9 * k, DARK_STONE, skip=('bottom',))
    s.box(b, 'render', 0, 0.75 * k, 0, 3.6 * k, 0.9 * k, 2.1 * k, '#8a2f28', skip=('bottom',))
    s.box(b, 'render', 0, 1.22 * k, 0, 3.8 * k, 0.12 * k, 2.3 * k, '#d8a83c')
    if detail < 2:
        for i in range(12 if detail == 0 else 5):
            n = 12 if detail == 0 else 5
            u = (-1.6 + (i + 0.5) * 3.2 / n) * k
            r = 1.5 / n * k
            plate(b, 'paint', s, [(u - r, 1.28 * k), (u + r, 1.28 * k), (u + r, 1.45 * k), (u, 1.6 * k), (u - r, 1.45 * k)], 0.95 * k, ('#d9527a', '#3f8f6a', '#e0b23a', BLUE)[i % 4])
        s.box(b, 'render', 0, 1.42 * k, -0.02, 3.2 * k, 0.32 * k, 1.8 * k, '#2f7d6a')
        if detail == 0:
            for a in (-1, 1):
                ball(b, 'paint', s.at(a * 1.0 * k, 0.72 * k, 1.07 * k), (0.32 * k, 0.2 * k, 0.05), '#e8e2d4', s.yaw, 1)
                ball(b, 'paint', s.at(a * 0.68 * k, 0.78 * k, 1.07 * k), (0.13 * k, 0.15 * k, 0.05), '#e8e2d4', s.yaw, 1)
    pts = [(-1.75, 1.2), (1.75, 1.2), (1.85, 2.4), (1.6, 3.3), (0.95, 3.95), (0.35, 4.25), (0, 4.6), (-0.35, 4.25), (-0.95, 3.95), (-1.6, 3.3), (-1.85, 2.4)]
    pts = [(u * k, h * k) for u, h in pts]
    plate(b, 'render', s, pts, -0.85 * k, shield)
    plate(b, 'render', s, pts[::-1], -1.1 * k, GREY)
    for (u0, h0), (u1, h1) in zip(pts[1:], pts[2:] + pts[:1]):
        b.face('render', [s.at(u0, h0, -0.85 * k), s.at(u0, h0, -1.1 * k), s.at(u1, h1, -1.1 * k), s.at(u1, h1, -0.85 * k)], '#d8a83c')
    disc_(b, 'paint', s, 0, 3.35 * k, -0.83 * k, 0.62 * k, '#2456a6', 14)
    disc_(b, 'paint', s, 0, 3.35 * k, -0.81 * k, 0.5 * k, '#7fb0d8', 14)
    buddha(b, s, 0, 1.55 * k, 0.05, 1.05 * k, detail)
    if detail < 2:
        for a in (-1, 1):  # his two disciples
            ball(b, 'paint', s.at(a * 1.35 * k, 2.1 * k, -0.6 * k), (0.17 * k, 0.5 * k, 0.14 * k), '#c4622c', s.yaw, 1)
            ball(b, 'paint', s.at(a * 1.35 * k, 2.72 * k, -0.6 * k), (0.12 * k, 0.15 * k, 0.12 * k), '#e0ae3c', s.yaw, 1)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.6, 0, 4.0 * k, 4.0, 2.6 * k)


def foot_gate(b, hard, p, yaw, ground, detail):
    """The gate at the foot, put up by the Tibetans: sea-green pillars carved with clouds, a painted beam, a gilt roof
    with the wheel and its deer."""
    s = Spot(p[0], p[1], yaw, ground(*p) + 0.1)
    half, high = 3.15, 4.9
    teal, pale = '#8fb0a8', '#e2e6d6'
    for a in (-1, 1):
        s.box(b, 'render', a * half, 0.3, 0, 1.7, 1.2, 1.7, GREY, skip=('bottom',))
        s.box(b, 'render', a * half, high / 2 + 0.3, 0, 1.25, high - 0.4, 1.25, teal, skip=('bottom', 'top'))
        if hard is not None:
            s.box(hard, 'collision', a * half, 2.4, 0, 1.5, 5, 1.5)
        if detail < 2:
            for k in (0, 2):
                q = s.turned(k)
                for i in range(9):  # clouds in low relief
                    u, y = (a if k == 0 else -a) * half + (0.18 if i % 2 else -0.18), 1.1 + i * 0.44
                    disc_(b, 'paint', q, u, y, 0.64, 0.27, pale, 9, 0.8)
                    disc_(b, 'paint', q, u + (0.06 if i % 2 else -0.06), y + 0.02, 0.65, 0.17, teal, 8, 0.8)
                    disc_(b, 'paint', q, u + (0.03 if i % 2 else -0.03), y, 0.66, 0.08, pale, 6)
                for e in (-1, 1):
                    q.box(b, 'paint', (a if k == 0 else -a) * half + e * 0.6, high / 2 + 0.3, 0.64, 0.08, high - 0.6, 0.04, '#d8a83c', skip=('back',))
    s.box(b, 'render', 0, high + 0.45, 0, half * 2 + 1.7, 1.3, 1.35, '#7fa39b')
    for k in (0, 2):
        q = s.turned(k)
        if detail < 2:
            for i in range(9):
                u = -3.2 + i * 0.8
                disc_(b, 'paint', q, u, high + 0.45, 0.69, 0.3, pale, 9, 0.8)
                disc_(b, 'paint', q, u + 0.05, high + 0.45, 0.7, 0.18, ('#7fa39b', '#b05a48', '#d2a94c')[i % 3], 8, 0.8)
            ball(b, 'gilt', q.at(0, high + 0.45, 0.72), (0.3, 0.42, 0.08), GILT, q.yaw, 1)
        for y, out, colour in ((high - 0.24, 0.72, '#d8a83c'), (high + 1.12, 0.85, '#b3402f'), (high + 1.3, 1.0, '#3f6fa8')):
            q.box(b, 'paint', 0, y, out - 0.1, half * 2 + 1.9, 0.16, 0.2, colour)
    s.box(b, 'wood', 0, high + 1.42, 0, half * 2 + 2.3, 0.14, 2.3, '#5a3a22')
    sheet_roof(b, s, half + 1.55, 1.55, high + 1.55, half + 0.6, 0.3, 0.85, '#d8a637', detail, fringe=['#3f6fa8', '#e8e2d0', '#b3402f'])
    s.box(b, 'gilt', 0, high + 2.5, 0, half * 2 + 1.0, 0.24, 0.5, GILT)
    wheel(b, s, 0, high + 2.6, 0, 1.0, detail)
    for a in (-1, 1):
        finial(b, s.at(a * (half + 0.3), high + 2.6, 0), 0.6, sides=6)


def wheel_house(b, hard, shapes, ground, detail):
    """The house of the great prayer wheel beside the road."""
    ring = [tuple(p) for p in shapes['manewheel']]
    c, yaw, w, d = fit(ring, math.pi / 2)
    s = Spot(c[0], c[1], yaw, max(ground(*p) for p in ring) + 0.15)
    w, d = w - 1.6, d - 1.4
    s.box(b, 'stone', 0, -0.3, 0, w + 1.2, 1.0, d + 1.2, STONE, skip=('bottom',))
    for a in (-1, 1):
        for e in (-1, 1):
            s.box(b, 'render', a * (w / 2 - 0.35), 2.2, e * (d / 2 - 0.35), 0.7, 4.2, 0.7, '#a5281f', skip=('top', 'bottom'))
            if hard is not None:
                s.box(hard, 'collision', a * (w / 2 - 0.35), 1.8, e * (d / 2 - 0.35), 0.7, 3.6, 0.7)
    lathe(b, 'gilt', s.at(0, 0.5, 0), [(0.2, 0), (1.25, 0.15), (1.32, 0.3), (1.32, 0.6), (1.24, 0.66), (1.24, 2.5), (1.32, 2.56), (1.32, 2.85), (1.2, 3.0), (0.2, 3.2)], (24, 12, 8)[detail], '#c4923a')
    if detail < 2:
        for h, colour in ((1.35, '#a5281f'), (1.95, '#23537a'), (2.55, '#a5281f')):
            lathe(b, 'paint', s.at(0, h, 0), [(1.26, 0), (1.26, 0.34)], 24 if detail == 0 else 12, colour)
    for side, q, half, out in sides(s, w / 2, d / 2):
        q.box(b, 'render', 0, 4.1, out - 0.3, half * 2 + 0.2, 0.7, 0.6, '#2f6a66')
        if detail < 2:
            for i in range(int(half * 2 / 0.7)):
                disc_(b, 'paint', q, -half + 0.35 + i * 0.7, 4.1, out + 0.02, 0.24, ('#d8a83c', '#b3402f', '#e8e2d0')[i % 3], 7)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.6, 0, 2.6, 3.6, 2.6)
    sheet_roof(b, s, w / 2 + 0.9, d / 2 + 0.9, 4.5, w * 0.2, d * 0.22, 1.2, '#d8a637', detail, fringe=['#3f6fa8', '#e8e2d0', '#b3402f'])
    s.box(b, 'render', 0, 6.0, 0, w * 0.36, 0.8, d * 0.36, '#a5281f')
    sheet_roof(b, s, w * 0.34, d * 0.34, 6.35, 0.12, 0.12, 0.9, '#d8a637', detail)
    finial(b, s.at(0, 7.2, 0), 0.7, sides=6)


def rest_house(b, hard, x, z, yaw, ground, detail, w=8.6, d=2.8):
    """A shelter for pilgrims beside the steps: a bench floor, posts, a brick back and a red tin roof."""
    f = Spot(x, z, yaw, 0)
    levels = [ground(*[f.at(a * w / 2, 0, c * d / 2)[i] for i in (0, 2)]) for a in (-1, 0, 1) for c in (-1, 1)]
    s = Spot(x, z, yaw, sorted(levels)[3] + 0.4)
    low = min(levels) - s.base - 0.5
    s.box(b, 'stone', 0, (low + 0.3) / 2, 0, w, 0.3 - low, d, DARK_STONE, skip=('bottom',))
    s.box(b, 'brick', 0, 1.6, -d / 2 + 0.15, w, 2.8, 0.3, '#ffffff', skip=('bottom',))
    for i in range(5):
        s.box(b, 'wood', -w / 2 + 0.2 + i * (w - 0.4) / 4, 1.6, d / 2 - 0.2, 0.2, 2.6, 0.2, TIMBER, skip=('top', 'bottom'))
    sheet_roof(b, s, w / 2 + 0.6, d / 2 + 0.6, 2.95, w / 2 - 0.8, 0.1, 0.95, '#8a3a2c', detail, 'tiles', horns=False)
    if hard is not None:
        s.box(hard, 'collision', 0, (low + 0.3) / 2, 0, w, 0.3 - low, d)
        s.box(hard, 'collision', 0, 1.6, -d / 2 + 0.15, w, 2.8, 0.3)


def approach(b, hard, line, run, shapes, ground, detail, lists):
    """All that stands beside the eastern stairway, from the gate on the road to the walls at its head."""
    def beside(d, off):
        p, v, y, yaw = on_run(run, d)
        x, z = p[0] + v[0] * off, p[1] + v[1] * off
        return x, z, yaw
    gate = min(range(len(run)), key=lambda i: math.dist(run[i][0], (-7097.5, -2701.9))) * 0.5
    p, v, y, yaw = on_run(run, gate)
    foot_gate(b, hard, p, yaw, ground, detail)
    # The court behind it: white and yellow chortens on their stone steps, then the lions and the three Buddhas.
    for i, (d, off, kind, k) in enumerate(((5, 5.0, 3, 1.15), (5, -5.0, 3, 1.15), (5, 8.6, 3, 1.0), (5, -8.6, 2, 1.2), (11, 6.2, 3, 1.5), (11, -6.4, 3, 1.35), (15.5, 9.8, 3, 1.1), (16, -10.0, 0, 1.3), (18, 5.8, 2, 1.1), (19, -5.8, 0, 1.15), (22, 10.8, 3, 0.95))):
        x, z, yaw = beside(gate + d, off)
        chaitya(b, hard, x, z, min(ground(x + a, z + c) for a in (-1, 1) for c in (-1, 1)) + 0.35, kind, k, yaw, detail, i)
    for a in (-1, 1):
        x, z, yaw = beside(gate + 27.5, a * 4.2)
        s = Spot(x, z, yaw, ground(x, z))
        block(b, s, 0, -0.3, 0, 1.3, 1.3, 1.6, colour=STONE)
        guardian(b, s, 0, 1.0, 0, 1.05, detail)
        if hard is not None:
            s.box(hard, 'collision', 0, 1.2, 0, 1.3, 2.6, 1.6)
    for d, off, k in ((34, 5.9, 1.0), (34, -5.9, 1.0), (35.5, -12.6, 0.95)):
        great_buddha(b, hard, *beside(gate + d, off), ground, detail, k)
    # Higher up, where the map marks more of them, and the shelter.
    far = min(range(len(run)), key=lambda i: math.dist(run[i][0], (-7240.9, -2734.5))) * 0.5
    for off in (6.2, -6.2):
        great_buddha(b, hard, *beside(far - 8 if off > 0 else far + 3, off), ground, detail, 0.8, '#a5452c' if off > 0 else '#3f6fa8')
    x, z = middle([tuple(p) for p in shapes['shelter']])
    rest_house(b, hard, x, z, fit([tuple(p) for p in shapes['shelter']], 0.0)[1], ground, detail)
    # The mounts of the five Buddhas, a pair each: Garudas lowest, lions by the top.
    length = (len(run) - 1) * 0.5
    for i, (d, make) in enumerate(((58, 'garuda'), (48, 'peacock'), (38.5, 'horse'), (29, 'elephant'), (19, 'lion'))):
        for a in (-1, 1):
            x, z, yaw = beside(length - d, a * 4.0)
            q, _, y, _ = on_run(run, length - d)
            s = Spot(x, z, yaw, y)
            low = ground(x, z) - y - 0.6
            s.box(b, 'stone', 0, (low + 0.75) / 2, 0, 1.75, 0.75 - low, 2.0, '#b5ada0', skip=('bottom',))
            if hard is not None:
                s.box(hard, 'collision', 0, 0.8, 0, 1.75, 2.6, 2.0)
            if make == 'garuda':
                garuda(b, s, 0, 0.75, 0, 1.0, detail)
            elif make == 'peacock':
                peacock(b, s, 0, 0.75, 0, 0.95, detail)
            elif make == 'horse':
                horse(b, s, 0, 0.75, 0, 0.95, detail)
            elif make == 'elephant':
                elephant(b, s, 0, 0.75, -0.1, 0.95, detail, '#ded8ca', 'paint')
            else:
                guardian(b, s, 0, 0.75, 0, 1.0, detail, '#e6dfd0')
    # Whitewashed banks of rock beside the steepest part, as in the photos, and small shrines on the way.
    if detail < 2:
        for i in range(26 if detail == 0 else 12):
            d = length - 10 - i * (54 / (26 if detail == 0 else 12))
            for a in (-1, 1):
                x, z, yaw = beside(d, a * (5.9 + 1.4 * chance(i, a, 3)))
                b.blob('stone', (x, ground(x, z) + 0.1, z), 1.1 + 0.8 * chance(i, a), ('#f4efe4', '#e2dccf', '#c2baac')[i % 3], seed=i * 2 + a, squash=0.7)
    for i, d in enumerate((84, 104, 126, 146, 166)):
        x, z, yaw = beside(d, (5.0 if i % 2 else -5.0))
        if math.dist((x, z), middle([tuple(p) for p in shapes['shelter']])) > 7:
            chaitya(b, hard, x, z, min(ground(x + a, z + c) for a in (-1, 1) for c in (-1, 1)) + 0.35, (0, 3, 1, 2)[i % 4], 0.95, yaw, detail, i)
    # The high walls either side of the last steps: old brick, stained, with a stone coping.
    for a, tall in ((-1, 1.35), (1, 1.1)):
        for i in range(8):
            d0, d1 = length - 17 + i * 2.1, length - 17 + (i + 1) * 2.1
            (x0, z0, _), (x1, z1, _) = beside(d0, a * 3.35), beside(d1, a * 3.35)
            s = Spot((x0 + x1) / 2, (z0 + z1) / 2, math.atan2(-(z1 - z0), x1 - x0), TOP)
            low = min(ground(x0, z0), ground(x1, z1)) - TOP - 0.7
            wide = math.dist((x0, z0), (x1, z1))
            # Stepped down the hill, a course at a time.
            top = min(tall, on_run(run, d1)[2] - TOP + 3.4)
            s.box(b, 'oldbrick', 0, (low + top) / 2, 0, wide + 0.04, top - low, 0.7, BRICKS[i % 4], skip=('bottom', 'top'))
            s.box(b, 'stone', 0, top + 0.06, 0, wide + 0.1, 0.16, 0.86, STONE)
            if hard is not None:
                s.box(hard, 'collision', 0, (low + top) / 2, 0, wide, top - low, 0.7)
            if detail == 0 and i in (3, 6):
                lists['perch'].append((*[s.at(0, 0, 0)[k] for k in (0,)], TOP + top + 0.14, s.at(0, 0, 0)[2], yaw))
    # Flags strung across the way.
    if detail < 2:
        for i, d in enumerate((gate + 16, gate + 24, 78, 97, 118, 139, 158, 180, 199, 217, 231, 243)):
            (x0, z0, _), (x1, z1, _) = beside(d, -7.5), beside(min(length, d + 7), 7.5)
            y = on_run(run, d)[2]
            for x, z in ((x0, z0), (x1, z1)):
                b.tube('wood', (x, ground(x, z) - 0.2, z), 0.07, 0.05, max(1.5, y + 5.0 - ground(x, z)), 5, '#6b5138')
            garland(b, (x0, y + 4.7, z0), (x1, y + 5.0, z1), 0.9, detail, seed=i * 3)


# ---- all of it -----------------------------------------------------------------------------------------------------

def paving(b, hard, rings, ground, floor, detail):
    """Flagstones wherever the hilltop is near enough level, and on the ledge behind the curved wall."""
    size = (3.2, 6.4, 9.6)[detail]
    for ring, steep, lift in rings:
        x0, z0 = min(p[0] for p in ring), min(p[1] for p in ring)
        for i in range(int((max(p[0] for p in ring) - x0) / size) + 1):
            for j in range(int((max(p[1] for p in ring) - z0) / size) + 1):
                pts = cut(ring, x0 + i * size, z0 + j * size, size)
                if len(pts) < 3 or min(math.dist(p, q) for p, q in zip(pts, pts[1:] + pts[:1])) < 1e-3:
                    pts = [p for k, p in enumerate(pts) if math.dist(p, pts[k - 1]) > 1e-3]
                    if len(pts) < 3:
                        continue
                ys = [floor(*p) for p in pts]
                if max(ys) - min(ys) > steep * size:
                    continue
                if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) > 0:
                    pts, ys = pts[::-1], ys[::-1]
                face = [(x, y + lift, z) for (x, z), y in zip(pts, ys)]
                tone = 0.78 + 0.22 * chance(i // 2, j // 2, int(x0))
                b.face('slabs', face, ('#eee2cf', '#e2dacb', '#f5e8d1')[int(chance(i, j) * 3)], uv=[(x / 1.6, -z / 1.6) for x, z in pts], shade=[tone] * len(pts))
                if hard is not None and any(y > ground(*p) + 0.05 for p, y in zip(pts, ys)):
                    hard.face('collision', face)


def wood(b, hard, data, shapes, ground, roads, lists, lines, precinct, built):
    """Trees and bushes on the slopes. Near the top none stands higher than the terrace, so the stupa is seen over
    them, as from the city."""
    hill = [tuple(p) for p in data['grounds'][str(HILL)]][:-1]
    xs, zs = [p[0] for p in WOOD], [p[1] for p in WOOD]
    edge = [p for p, _ in along(precinct + [precinct[0]], 3.0)]
    way = [[p for p, _ in along(line, 2.0)] for line in lines]
    cells = {}
    trees = 0
    for k in range(26000):
        p = (min(xs) + chance(k, 11) * (max(xs) - min(xs)), min(zs) + chance(k, 12) * (max(zs) - min(zs)))
        if not inside(p, WOOD) or not inside(p, hill) or clearance(p, roads) < 3.5:
            continue
        g = ground(*p)
        near = min(math.dist(p, q) for q in edge)
        flat = inside(p, precinct) and g > 74
        stairs = min(math.dist(p, q) for line in way for q in line)
        if flat or stairs < 4.6 or any(inside(p, r) for r in built):
            continue
        shrub = k % 3 == 0 or near < 14
        gap = 1.7 if near < 14 else 2.2 if shrub else 5.0 + 1.6 * chance(k, 14)
        c = (int(p[0] // 7), int(p[1] // 7))
        if any(math.dist(p, q) < gap for a in (-1, 0, 1) for e in (-1, 0, 1) for q in cells.get((c[0] + a, c[1] + e), [])):
            continue
        if shrub:
            if len(lists['shrubs']) < (1000 if near < 14 else 700):
                cells.setdefault(c, []).append(p)
                lists['shrubs'].append([round(p[0], 1), round(p[1], 1), round(0.9 + 1.2 * chance(k, 13), 2)])
            continue
        size = 1.35 + 1.05 * chance(k, 13)
        if near < 34 or inside(p, precinct):
            size = min(size, (TOP + 1.0 - g) / 5.4)
        if size < 0.55 or trees >= 1250:
            continue
        cells.setdefault(c, []).append(p)
        lists['trees'].append([round(p[0], 1), round(p[1], 1), round(size, 2)])
        hard.box('collision', (p[0], g + 1.5, p[1]), (0.5, 3.0, 0.5), skip=('top', 'bottom'))
        trees += 1
    # The two old trees of the platform, by the view and by the chaityas (the photos show them).
    for x, z, size in ((-7327.0, -2737.5, 1.25), (-7371.5, -2795.0, 1.5)):
        lists['trees'].append([x, z, size])
        hard.box('collision', (x, ground(x, z) + 1.5, z), (0.6, 3.0, 0.6))
    return trees


def swayambhu(detail, ground, solid, data, world, lists):
    b, before = Build(), set(LIONS)
    hard = solid if detail == 0 else None
    shapes = outlines()
    shapes = {**shapes['shapes'], 'houses': shapes['houses'], 'niches': list(shapes['niches'].values())}
    precinct = [tuple(p) for p in data['grounds'][str(PRECINCT)]][:-1]
    lines = stairways(data)
    corner = ledge(shapes)
    floor = lambda x, z: max(TOP, ground(x, z)) if inside((x, z), corner) else ground(x, z)
    xs, zs = [p[0] for p in WOOD], [p[1] for p in WOOD]
    roads = world.near((min(xs), min(zs), max(xs), max(zs)), 20)
    lists.setdefault('perch', [])

    # The ledge, the rest of the hilltop, and the court at the foot.
    whole = [p for p in precinct]
    foot = [(-7083.5, -2714.5), (-7082.0, -2696.0), (-7096.0, -2688.0), (-7122.0, -2680.0), (-7126.5, -2699.0), (-7106.0, -2711.0)]
    paving(b, hard, [(whole, 0.34, 0.1), (corner, 9, 0.11), (foot, 0.4, 0.1)], ground, floor, detail)
    brink(b, hard, shapes, ground, detail)

    centre = middle([tuple(p) for p in shapes['cube']])
    # What the garlands run to: roofs, the towers' shoulders, and poles at the edge of the round path.
    anchors, poles = [], []
    # Clear of the houses, the towers, the vajra with its lions and the ticket booth.
    taken = [moved([tuple(p) for p in r], 0.9) for r in [v for k, v in shapes.items() if k in ('harati', 'devdharma', 'karmaraja', 'museum', 'agam', 'vasupura', 'vayupura', 'gyanmala', 'bhairav', 'drukpa', 'karma', 'market')] + shapes['houses']]
    standing = [((-7335.6, -2761.8), 5), ((-7345.1, -2736.7), 5), ((-7328.4, -2746.9), 4.8), ((-7322.6, -2743.6), 2.6)]
    for k in range(18):
        a = TURN + (k + 0.5) * math.tau / 18
        for step in (0, -1.5, 1.5, -3, 3, -5, 5, -7):
            reach = 25 + 8 * chance(k, 21) + step
            x, z = centre[0] + reach * math.sin(a), centre[1] + reach * math.cos(a)
            if min(math.dist((x, z), p) - r for p, r in standing) > 0 and not any(inside((x, z), r) for r in taken):
                break
        poles.append((x, z))
        y = floor(x, z) + 5.2
        anchors.append(((x, y, z), 0))
        if detail < 2:
            b.tube('paint', (x, floor(x, z) - 0.2, z), 0.06, 0.04, 5.5, 5, '#8b8f92')
    for x, z, h in ((-7335.6, -2761.8, 16.2), (-7345.1, -2736.7, 16.2), (-7372.2, -2768.5, 9.0), (-7383.6, -2757.0, 11.5), (-7323.3, -2782.0, 8.5), (-7361.8, -2733.0, 8.0)):
        anchors.append(((x, TOP + h, z), 0))
    stupa(b, hard, shapes, ground, detail, anchors)
    rings = [[tuple(p) for p in data['grounds'][str(k)]][:-1] for k in TOWERS]
    tower(b, hard, rings[0], detail)
    tower(b, hard, rings[1], detail, shrine=math.atan2(centre[0] + 3.5 - middle(rings[1])[0], centre[1] - 6 - middle(rings[1])[1]))
    harati(b, hard, shapes, detail)
    drukpa(b, hard, shapes, ground, detail)
    karmaraja(b, hard, shapes, detail)
    lesser_shrines(b, hard, shapes, ground, detail)
    shantipur(b, hard, shapes, ground, detail)
    houses(b, hard, shapes, ground, detail)
    vajra(b, hard, shapes, detail)
    booth(b, hard, ground, detail)
    # The red Akshobhya before Shantipur.
    great_buddha(b, hard, -7358.6, -2820.2, 0.35, ground, detail, 0.85, '#a5281f')

    inner = [p for p in precinct]
    paths = [[(-7325.5, -2750.4), (-7339.1, -2753.5)], [(-7361.0, -2771.0), (-7364.0, -2784.0), (-7363.0, -2806.0), (-7360.0, -2822.0)], [(-7366.0, -2751.0), (-7383.0, -2742.0)], [(-7372.0, -2776.0), (-7386.0, -2784.0), (-7385.0, -2800.0)], [(-7340.0, -2768.0), (-7350.0, -2782.0)]]
    keep = lambda p: inside(p, inner) and ground(*p) > TOP - 0.25 or inside(p, corner) and ground(*p) > TOP - 0.25
    field(b, hard, shapes, ground, detail, keep, paths, poles)

    start = min(range(200), key=lambda i: math.dist(along(lines[0], 0.5)[i][0], (-7097.5, -2701.9))) * 0.5
    runs = [steps(b, hard, line, half, ground, roads, detail, rise=rise, court=court) for line, half, rise, court in zip(lines, (2.4, 1.3, 1.3), (0.165, 0.18, 0.18), (start + 27, 0, 0))]
    approach(b, hard, lines[0], runs[0], shapes, ground, detail, lists)
    wheel_house(b, hard, shapes, ground, detail)

    if detail == 0:
        # Macaques on the ledges: the drum's shelf, the coping by the steps, the rail over the valley, roofs.
        perches = lists.pop('perch')
        rail = [p for p, _ in along([tuple(p) for p in shapes['parapet']], 1.6)]
        for k in (5, 6, 13, 21, 22):
            perches.append((rail[k][0], TOP + 1.37, rail[k][1], chance(k, 1) * math.tau))
        for a in (0.55, 2.35, 3.95):
            perches.append((centre[0] + 12.95 * math.sin(a), TOP + 2.2, centre[1] + 12.95 * math.cos(a), a))
        c = middle([tuple(p) for p in shapes['karmaraja']])
        perches.append((c[0] - 5.4, TOP + 8.05, c[1] + 6.0, 2.0))
        for k, (x, y, z, yaw) in enumerate(perches):
            monkey(b, x, y, z, yaw, 0.85 + 0.35 * chance(k, 2))
        built = [moved([tuple(p) for p in r], 2.2) for r in [shapes[n] for n in ('karmaraja', 'museum', 'shantipur', 'dipankar', 'agnipura', 'yogamvar', 'avalokiteshvara', 'avalokiteshvara2', 'drukpa', 'shelter', 'manewheel')] + shapes['houses']] + [foot, corner]
        wood(b, hard, data, shapes, ground, roads, lists, lines, precinct, built)
        lists['flocks'] += [[round(centre[0] + 18, 1), round(centre[1] + 8, 1), 4, 40], [round(centre[0] - 14, 1), round(centre[1] + 15, 1), 3, 25]]
    lists.pop('perch', None)
    gather(detail, lists, before)
    return b


def clears(data):
    """Ground where the generated town must leave no house and no tree of its own."""
    return [WOOD, band(stairways(data)[2], 5.0), [tuple(p) for p in data['grounds'][str(PRECINCT)]][:-1]]
