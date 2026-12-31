# Patan Durbar Square (पाटन दरबार क्षेत्र).
#
# Measured (OpenStreetMap, cut by scripts/make-patan.py): the outline, angle and place of every monument,
# palace court, sunken tap and house named in data/patan.json; the heights of the plinths, of Chyasin
# Dega's colonnade and of Degutale's storeys. Shapes, storeys, colours and materials follow photos of
# 2013-2024 and the user's view from the south (CREDITS.md), as the square stands since the rebuilding
# after the 2015 earthquake: Jagannarayan, Hari Shankar, Bhimsen and Vishwanath whole again, and Bhaidega
# with the three roofs that take the place of its white dome.
# ESTIMATED from the photos: all other heights and roof widths; the lion pillar before Bhimsen, the
# notice board, ticket hut, posts and chains, the rail round the pigeons, the depth of Manga Hiti and of the
# fountain, the two low houses across the road (their mapped outline squared off), and how the windows of the plainer walls are shared out;
# Bhaidega's roofs (no photo of it finished was found). Carvings and statues are simplified, not copies.
import json
import math
from common import Build, DATA, chance, clearance, inside
from temples import (LIONS, SHADOW, TIMBER, TIMBER_DARK, WHITE, Spot, beam, door, edges_of, fit, lathe, lion, panel, window)
from temples import screen as full_screen
from bhaktapur import finial as full_finial
from bhaktapur import (EAST, NORTH, SOUTH, WEST, arched, awning, ball, beast, block, climb, elephant, gather, limb, little_shrine, moved, post, sides, terrace, wares, wrestler)

GILT, GOLD_DARK = '#c9973a', '#8f6a26'
OAK, OAK_DARK, CARVED = '#9c6647', '#6b4430', '#a05f40'
FRESH = (OAK, OAK_DARK, CARVED, '#b0774f')
AGED = ('#8c948e', '#666c68', '#9aa39c', '#b4beb6')  # the museum's timber, weathered grey-brown against its red brick
# Krishna Mandir's dark stone, and Chyasin Dega's paler one.
GREY, GREY_DARK, GREY_DEEP = '#857b70', '#625a52', '#4a433d'
SAND, SAND_DARK = '#d9c7a9', '#a8977e'
STONE, STONE_DARK = '#cabfab', '#9a8f7e'
# Tiles weather slope by slope and row by row.
TILES = ('#fff6ee', '#f1ddcf', '#dcc0ac', '#ffeeda', '#d2bbaa', '#efd5bf', '#fbe2c0', '#cbbba4')
SHEET = '#8d8f86'  # the old copper of the topmost roofs
RIDGE = '#e6cfbd'
RED = '#8a2119'

# The brick floor: the square, the street before the palace, and the ground round Manga Hiti. Its edge
# runs a little way under the roads, whose tarmac is cut out of it.
PAVED = [(-3943.0, 1768.0), (-3914.3, 1776.4), (-3911.5, 1779.4), (-3899.6, 1783.2), (-3902.0, 1791.0), (-3902.6, 1795.0), (-3884.5, 1799.8), (-3886.6, 1821.6),
         (-3919.0, 1812.6), (-3931.0, 1866.0), (-3943.6, 1917.6), (-3946.6, 1920.0), (-3967.2, 1896.6), (-4001.0, 1872.2), (-3994.0, 1849.0), (-3981.6, 1853.6), (-3977.4, 1834.2), (-3971.6, 1817.3),
         (-3966.6, 1816.2), (-3962.6, 1808.6), (-3958.0, 1798.0), (-3947.6, 1782.8)]
STREET = [(-3950.5, 1896.6), (-3926.0, 1809.0), (-3916.9, 1776.4)]  # the kerb and drain between the temples and the street
PIT = [(-3903.6, 1800.2), (-3889.9, 1803.9), (-3893.7, 1817.6), (-3907.4, 1813.9)]
PIT_FLOOR, FOUNTAIN_FLOOR = 2.7, 1.6  # src/shared/pads.json digs deeper, so that no slope of the ground stands out of them
FOUNTAIN = (-3965.8, 1875.9)
SOUTH_WEST = ([(-3983.5, 1897.6), (-3974.6, 1904.7), (-3969.5, 1900.5), (-3979.3, 1892.3)], [(-3970.6, 1906.0), (-3975.7, 1919.5), (-3965.0, 1924.4), (-3960.5, 1911.0)])  # way 329642486, squared off and kept clear of the road


def outlines():
    return json.load(open(f'{DATA}/patan.json', encoding='utf8'))


# ---- ground ------------------------------------------------------------------------------------------

def clip(poly, keep):
    """A polygon cut by a line: `keep` is positive on the side that stays."""
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        a, c = keep(p), keep(q)
        if a >= 0:
            out.append(p)
        if (a > 0 > c) or (a < 0 < c):
            t = a / (a - c)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def floor(b, mat, ring, ground, step, roads, tint, holes=(), hard=None):
    """Brick laid over the square in cells, cut clean along its edge, the carriageways and the pits."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    x0, z0 = min(p[0] for p in ring), min(p[1] for p in ring)
    for i in range(int((max(p[0] for p in ring) - x0) / step) + 1):
        for j in range(int((max(p[1] for p in ring) - z0) / step) + 1):
            x, z = x0 + i * step, z0 + j * step
            poly = list(ring)
            for keep in (lambda p: p[0] - x, lambda p: x + step - p[0], lambda p: p[1] - z, lambda p: z + step - p[1]):
                poly = clip(poly, keep) if len(poly) > 2 else []
            for a, c, half in roads:
                if len(poly) < 3:
                    break
                n = math.dist(a, c) or 1
                d = ((c[0] - a[0]) / n, (c[1] - a[1]) / n)
                mid = (x + step / 2 - a[0], z + step / 2 - a[1])
                along = mid[0] * d[0] + mid[1] * d[1]
                if not -0.6 * step < along < n + 0.6 * step:
                    continue
                off = mid[1] * d[0] - mid[0] * d[1]
                if abs(off) > half + step:
                    continue
                side = 1 if off > 0 else -1
                poly = clip(poly, lambda p: side * ((p[1] - a[1]) * d[0] - (p[0] - a[0]) * d[1]) - half + 0.05)
            if len(poly) < 3:
                continue
            c = tint(i, j)
            pieces = [poly]
            for hole in holes:  # each a convex outline, its corners counted so that the inside lies left
                turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(hole, hole[1:] + hole[:1])) > 0
                cut = hole if turn else hole[::-1]
                rest = []
                for left in pieces:
                    for p, q in zip(cut, cut[1:] + cut[:1]):
                        side = lambda e: (q[0] - p[0]) * (e[1] - p[1]) - (q[1] - p[1]) * (e[0] - p[0])
                        rest.append(clip(left, lambda e: -side(e)))
                        left = clip(left, side) if len(left) > 2 else []
                        if len(left) < 3:
                            break
                pieces = [q for q in rest if len(q) > 2]
            for tri, poly in ((t, q) for q in pieces for t in tessellate_polygon([[Vector((px, pz, 0)) for px, pz in q]])):
                t = [poly[k] for k in tri]
                area = (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][1] - t[0][1])
                if abs(area) < 1e-4:
                    continue
                if area < 0:
                    t = t[::-1]
                # Round the tap the game's ground, four metres a step, falls away under the brick.
                if hard is not None and min(math.dist(q, p) for q in t for p in PIT) < 10:
                    hard.face('collision', [(px, ground(px, pz) + 0.05, pz) for px, pz in t])
                b.face(mat, [(px, ground(px, pz) + 0.05, pz) for px, pz in t], c, uv=[(px / 1.6, -pz / 1.6) for px, pz in t])


def strip(b, mat, line, ground, wide, lift, colour, step=2.5, top=None):
    """A band laid along a line over uneven ground; with `top` a kerb of that height."""
    for a, c in zip(line, line[1:]):
        n = max(1, round(math.dist(a, c) / step))
        yaw = math.atan2(-(c[1] - a[1]), c[0] - a[0])
        s = Spot(0, 0, yaw, 0)
        for k in range(n):
            p, q = ((a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t) for t in (k / n, (k + 1) / n))
            off = lambda e, w, y: (e[0] + s.v[0] * w, ground(*e) + y, e[1] + s.v[1] * w)
            w, y = wide / 2, lift if top is None else top
            shade = 0.88 + 0.12 * chance(k, a[0])
            b.face(mat, [off(p, w, y), off(q, w, y), off(q, -w, y), off(p, -w, y)], colour, shade=[shade] * 4)
            if top is not None:
                b.face(mat, [off(p, w, -0.15), off(q, w, -0.15), off(q, w, y), off(p, w, y)], colour, shade=[shade * 0.86] * 4)
                b.face(mat, [off(q, -w, -0.15), off(p, -w, -0.15), off(p, -w, y), off(q, -w, y)], colour, shade=[shade * 0.86] * 4)


# ---- roofs and struts --------------------------------------------------------------------------------

def finial(b, at, size, mat='gilt', colour=GILT, sides=8):
    """A gilt pinnacle; with five sides or fewer, as from far off, in fewer turns."""
    if sides > 5:
        return full_finial(b, at, size, mat, colour, sides)
    lathe(b, mat, at, [(r * size, h * size) for r, h in ((0.52, 0), (0.3, 0.26), (0.46, 0.5), (0.16, 0.84), (0.2, 1.0), (0, 1.8))], sides, colour)


def cornice(b, s, length, y, detail):
    """The stepped courses of moulded brick under a floor line, over a row of little blocks."""
    s.box(b, 'brick', 0, y - 0.19, 0.06, length, 0.09, 0.12, '#f0d8cc', skip=('back', 'left', 'right'))
    s.box(b, 'brick', 0, y + 0.23, 0.1, length, 0.08, 0.2, '#f6e4da', skip=('back', 'left', 'right'))
    if detail == 0:
        n = max(1, round(length / 0.5))
        for i in range(n):
            s.box(b, 'brick', -length / 2 + (i + 0.5) * length / n, y - 0.3, 0.05, 0.2, 0.12, 0.1, '#d8bcae', skip=('back', 'top'))


def screen(b, s, u, y, w, h, detail, arched=False, out=0.0):
    """A window's carved screen; from a little way off its jambs are one board behind it."""
    if detail == 0:
        return full_screen(b, s, u, y, w, h, 0, arched, out)
    if detail == 1:
        panel(b, 'wood', s, u - w / 2 - 0.16, u + w / 2 + 0.16, y, y + h, 0.035 + out, OAK_DARK)
    full_screen(b, s, u, y, w, h, 2, False, out + 0.02)


def walls(b, hard, spot, hw, hd, y, h, detail, mat='brick', colour=WHITE):
    """The brick walls of a storey between their sills, plates and corner posts."""
    spot.box(b, mat, 0, y + h / 2, 0, hw * 2, h, hd * 2, colour, skip=('bottom', 'top'))
    if hard is not None:
        spot.box(hard, 'collision', 0, y + h / 2, 0, hw * 2, h, hd * 2)
    flat = ('back', 'left', 'right')
    for _, s, half, out in sides(spot, hw, hd):
        s.box(b, 'wood', 0, y + 0.1, out + 0.05, half * 2 + 0.24, 0.2, 0.12, OAK, skip=flat + ('bottom',))
        s.box(b, 'wood', 0, y + h - 0.13, out + 0.07, half * 2 + 0.3, 0.26, 0.17, OAK_DARK, skip=flat + ('top',))
        if detail < 2:
            s.box(b, 'brick', 0, y + h - 0.34, out + 0.04, half * 2 + 0.1, 0.12, 0.1, '#ecd6ca', skip=flat + ('top',))
            s.box(b, 'wood', half, y + h / 2, out, 0.2, h, 0.2, OAK, skip=('back', 'left', 'top', 'bottom'))
            s.box(b, 'wood', -half + 0.05, y + h / 2, out, 0.1, h, 0.2, OAK, skip=('back', 'left', 'top', 'bottom'))


def boards(b, s, u, y, w, h, detail, tone=FRESH):
    """The long lintel and sill that run out past a window on each side, stepped at the ends."""
    for edge, up in ((y - 0.09, -1), (y + h + 0.09, 1)):
        s.box(b, 'wood', u, edge, 0.11, w + 0.85, 0.17, 0.22, tone[0], skip=('back',) if detail == 0 else ('back', 'left', 'right'))
        if detail == 0:
            run = (w + 0.75) / 2
            b.face('lattice', [s.at(u - run, edge - 0.055, 0.225), s.at(u + run, edge - 0.055, 0.225), s.at(u + run, edge + 0.055, 0.225), s.at(u - run, edge + 0.055, 0.225)], '#ffe8d4', uv=[(0, 0.42), (run * 4, 0.42), (run * 4, 0.58), (0, 0.58)])
            s.box(b, 'wood', u, edge + up * 0.13, 0.07, w + 0.55, 0.09, 0.14, tone[1], skip=('back', 'left', 'right'))
            for side in (-1, 1):
                s.box(b, 'wood', u + side * (w / 2 + 0.3), edge - up * 0.17, 0.06, 0.18, 0.17, 0.11, tone[1], skip=('back', 'bottom' if up < 0 else 'top'))


def rect(s, hw, hd):
    return [s.at(u, 0, v)[::2] for u, v in ((-hw, hd), (hw, hd), (hw, -hd), (-hw, -hd))]


def octagon(c, r, turn):
    return [(c[0] + r * math.cos(turn + k * math.tau / 8), c[1] - r * math.sin(turn + k * math.tau / 8)) for k in range(8)]


def tiled(b, low, high, y0, y1, detail, mat='tiles', tint=None, hips=True, tips=0.0, bells=False, valance=None, skip=()):
    """A roof from the eave outline `low` up to the outline `high`: rows of tiles, each lapping the one
    below, with ridges on the hips, a fascia, a boarded soffit and what hangs from the eave."""
    count = len(low)
    for i in range(count):
        if i in skip:
            continue
        j = (i + 1) % count
        p, q, r, t = low[i], low[j], high[j], high[i]
        if (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0]) > 0:
            p, q, r, t = q, p, t, r
        run = math.dist(p, q)
        if run < 0.05:
            continue
        away = math.hypot((p[0] + q[0] - r[0] - t[0]) / 2, (p[1] + q[1] - r[1] - t[1]) / 2)
        slope = math.hypot(away, y1 - y0)
        n = max(1, round(slope / (0.62, 1.8, 99)[detail]))
        m = max(1, round(run / 2.6)) if detail == 0 else 1
        lift = 0.06 if n > 1 else 0.0
        def at(u, w, up=0.0):
            x0, z0 = p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u
            x1, z1 = t[0] + (r[0] - t[0]) * u, t[1] + (r[1] - t[1]) * u
            return (x0 + (x1 - x0) * w, y0 + (y1 - y0) * w + up, z0 + (z1 - z0) * w)
        for c in range(n):
            w0, w1 = c / n, (c + 1) / n
            for k in range(m):
                u0, u1 = k / m, (k + 1) / m
                colour = tint or TILES[int(chance(c, k + i * 7, p[0]) * len(TILES))]
                b.face(mat, [at(u0, w0, lift), at(u1, w0, lift), at(u1, w1), at(u0, w1)], colour, uv=[(run * u0 / 2, slope * w0 / 2), (run * u1 / 2, slope * w0 / 2), (run * u1 / 2, slope * w1 / 2), (run * u0 / 2, slope * w1 / 2)])
            if detail == 0 and lift:
                b.face(mat, [at(0, w0, -0.02), at(1, w0, -0.02), at(1, w0, lift), at(0, w0, lift)], '#a58c7e', uv=[(0, 0), (run / 2, 0), (run / 2, 0.03), (0, 0.03)])
        if mat != 'tiles' and detail == 0:  # standing seams
            for k in range(1, max(2, int(run / 0.75))):
                u = k / max(2, int(run / 0.75))
                beam(b, mat, at(u, 0, 0.03), at(u, 1, 0.03), 0.06, tint, sides=(1, 2, 3))
        beam(b, 'wood', at(0, 0, -0.08), at(1, 0, -0.08), 0.16, OAK_DARK)
        b.face('wood', [(t[0], y0 - 0.04, t[1]), (r[0], y0 - 0.04, r[1]), (q[0], y0 - 0.04, q[1]), (p[0], y0 - 0.04, p[1])], '#7a4c36')
        nx, nz = (p[0] + q[0] - r[0] - t[0]), (p[1] + q[1] - r[1] - t[1])
        d = math.hypot(nx, nz) or 1
        nx, nz = nx / d * 0.1, nz / d * 0.1
        if valance and detail < 2:
            f = lambda e, y: (e[0] + nx, y, e[1] + nz)
            m = max(1, round(run / 0.42)) if detail == 0 else 1
            for k in range(m):  # hung in pleats
                e, g = ((p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v) for v in (k / m, (k + 1) / m))
                b.face('cloth', [f(e, y0 - 0.42), f(g, y0 - 0.42), f(g, y0 - 0.05), f(e, y0 - 0.05)], valance if k % 2 else '#6d1812')
        if bells and detail == 0:
            for k in range(int(run / 0.6)):
                u = (k + 0.5) / int(run / 0.6)
                x, y, z = at(u, 0, -0.16)
                ex, ez = (q[0] - p[0]) / run * 0.05, (q[1] - p[1]) / run * 0.05
                b.face('gilt', [(x - ex + nx, y - 0.17, z - ez + nz), (x + ex + nx, y - 0.17, z + ez + nz), (x + nx, y, z + nz)], GOLD_DARK)
    if hips and detail < 2:
        for i in range(count):
            if (i in skip) and ((i - 1) % count in skip):
                continue
            a, c = low[i], high[i]
            beam(b, mat, (a[0], y0 + 0.1, a[1]), (c[0], y1 + 0.1, c[1]), 0.24 if mat == 'tiles' else 0.14, tint or RIDGE)
            if tips:
                n = math.dist(a, c) or 1
                e = ((a[0] - c[0]) / n * tips, (a[1] - c[1]) / n * tips)
                if detail:
                    limb(b, 'metal', (a[0], y0 + 0.02, a[1]), (a[0] + e[0], y0 + tips * 0.8, a[1] + e[1]), 0.1, 0.01, '#5e4a30', 3)
                    continue
                limb(b, 'metal', (a[0] - e[0] * 0.3, y0 + 0.02, a[1] - e[1] * 0.3), (a[0] + e[0] * 0.6, y0 + 0.1, a[1] + e[1] * 0.6), 0.1, 0.07, '#5e4a30', 4)
                limb(b, 'metal', (a[0] + e[0] * 0.6, y0 + 0.1, a[1] + e[1] * 0.6), (a[0] + e[0], y0 + tips * 0.8, a[1] + e[1]), 0.07, 0.01, '#5e4a30', 4)


def props(b, faces, y, reach, detail, drop=1.4, gap=1.05):
    """Carved struts leaning out from a wall to hold the eave; faces: (Spot facing out, half width, out)."""
    if detail == 2:
        return
    for s, half, out in faces:
        n = max(1, round(half * 2 / (gap if detail == 0 else gap * 2)))
        if detail == 0:
            s.box(b, 'wood', 0, y - drop - 0.08, out + 0.06, half * 2 + 0.16, 0.16, 0.16, OAK, skip=('back',))
        for i in range(n + 1):
            u = -half + 0.12 + i * (half * 2 - 0.24) / n
            foot, head = s.at(u, y - drop, out + 0.08), s.at(u, y - 0.1, out + reach * 0.86)
            beam(b, 'wood', foot, head, 0.14, OAK_DARK, sides=(0, 1, 3))
            if detail == 0:  # the deity carved on it
                mix = lambda t: tuple(p + (q - p) * t for p, q in zip(foot, head))
                beam(b, 'wood', mix(0.22), mix(0.66), 0.24, ('#b0593a', CARVED, '#8f6a3f')[i % 3], sides=(0, 1, 3))


def wall_faces(s, hw, hd):
    return [(q, half, out) for _, q, half, out in sides(s, hw, hd)]


def crown(b, at, k, detail, spikes=True):
    """The gilt bell and finial on a temple's top, with its ring of little ones."""
    n = (12, 8, 5)[detail]
    turned = ((0.75, -0.2), (0.78, 0.06), (0.5, 0.16), (0.52, 0.34), (0.44, 0.72), (0.26, 0.98), (0.34, 1.06), (0.16, 1.2), (0.26, 1.42), (0.1, 1.62), (0.17, 1.8), (0.06, 1.98), (0.03, 2.5), (0, 2.55))
    if detail:
        turned = turned[::3] + turned[-1:]
    lathe(b, 'gilt', at, [(r * k, h * k) for r, h in turned], n)
    if spikes and detail == 0:
        for i in range(4):
            a = math.pi / 4 + i * math.pi / 2
            lathe(b, 'gilt', (at[0] + 0.62 * k * math.cos(a), at[1] + 0.05 * k, at[2] + 0.62 * k * math.sin(a)), [(r * k, h * k) for r, h in ((0.12, 0), (0.14, 0.2), (0.05, 0.34), (0.08, 0.46), (0, 0.8))], 5)


def storeys(b, hard, s, tiers, detail, peak=0.85, top_mat='tiles', bells=True, valance=None, screens=True):
    """Storeys of brick and timber one over another, each under its roof.
    tiers: (half width, half depth, foot, eave, eave half width, eave half depth, rise); a foot of None: no wall of its own."""
    for k, (hw, hd, y, eave, ew, ed, rise) in enumerate(tiers):
        last = k == len(tiers) - 1
        if y is not None:
            walls(b, hard if k == 0 else None, s, hw, hd, y - 0.15, eave - y + 0.15, detail)
            tall = eave - y
            if k and screens:
                for q, half, out in wall_faces(s, hw, hd):
                    n = max(1, round(half * 2 / 1.5))
                    for i in range(n):
                        window(b, q, -half + (i + 0.5) * 2 * half / n, y + 0.28, out, min(0.95, half * 1.1 / n), max(0.45, min(1.15, tall - 1.0)), max(1, detail) if tall < 1.5 else detail)
        reach = ew - hw
        props(b, wall_faces(s, hw, hd), eave, reach, detail, drop=min(1.7, max(0.75, reach * 0.95)))
        iw, idp = (0.22, 0.22 * hd / hw) if last else tiers[k + 1][:2]
        mat = top_mat if last else 'tiles'
        tiled(b, rect(s, ew, ed), rect(s, iw, idp), s.base + eave, s.base + eave + rise, detail, mat, None if mat == 'tiles' else (SHEET if mat == 'metal' else '#c79a45'), tips=0.55, bells=bells, valance=valance)
        if last:
            crown(b, s.at(0, eave + rise, 0), peak, detail)


# ---- stone ------------------------------------------------------------------------------------------

def stage(b, hard, s, w, d, y0, y1, colour, detail, fret=False):
    """One step of a stone plinth: foot, waist and lip, their faces flush enough to stand on each other."""
    h = y1 - y0
    s.box(b, 'stone', 0, (y0 + y1) / 2, 0, w - 0.16, h, d - 0.16, colour, skip=('bottom', 'top'))
    s.box(b, 'stone', 0, y1 - 0.09, 0, w, 0.18, d, colour, skip=('bottom',))
    if detail < 2:
        s.box(b, 'stone', 0, y0 + 0.11, 0, w, 0.24, d, colour, skip=('bottom',))
    if fret and detail == 0:
        for _, q, half, out in sides(s, w / 2 - 0.08, d / 2 - 0.08):
            n = round(half * 2 / 0.44)
            for i in range(n):  # little panels sunk in the waist
                u = -half + (i + 0.5) * 2 * half / n
                panel(b, 'stone', q, u - 0.13, u + 0.13, y0 + 0.28, y1 - 0.22, out + 0.012, GREY_DEEP)
    if hard is not None:
        s.box(hard, 'collision', 0, (y0 + y1) / 2, 0, w, h, d)


def shaft(b, s, u, y, v, h, thick, colour, detail, mat='stone'):
    if detail == 2:
        s.box(b, mat, u, y + h / 2, v, thick, h, thick, colour, skip=('top', 'bottom'))
        return
    if detail == 0:
        s.box(b, mat, u, y + 0.09, v, thick * 1.5, 0.18, thick * 1.5, colour, skip=('bottom',))
    s.box(b, mat, u, y + h / 2, v, thick * 0.86, h, thick * 0.86, colour, skip=('top', 'bottom'))
    if detail == 0:
        s.box(b, mat, u, y + h * 0.3, v, thick * 1.08, h * 0.2, thick * 1.08, colour, skip=('top', 'bottom'))
        s.box(b, mat, u, y + h * 0.72, v, thick * 1.12, 0.08, thick * 1.12, colour, skip=('top',))
        s.box(b, mat, u, y + h - 0.32, v, thick * 1.4, 0.12, thick * 1.4, colour, skip=('top',))
    s.box(b, mat, u, y + h - 0.1, v, thick * 2.4, 0.2, thick * 1.1, colour, skip=('top',))


def cusps(b, s, a, c, top, v, deep, colour, mat, m=5):
    """A cusped arch cut in the slab between two pillars, seen from both sides."""
    drop = lambda x: 0.08 + deep * abs(2 * (x - a) / (c - a) - 1) ** 2.0
    for k in range(m):
        p, q = a + (c - a) * k / m, a + (c - a) * (k + 1) / m
        face = [s.at(p, top - drop(p), v), s.at((p + q) / 2, top - drop((p + q) / 2) - 0.05, v), s.at(q, top - drop(q), v), s.at(q, top, v), s.at(p, top, v)]
        b.face(mat, face, colour)
        b.face(mat, face[::-1], colour)


def arches(b, s, u0, u1, y, v, h, n, detail, colour, thick=0.26, mat='stone', hard=None, first=0):
    """Pillars and cusped arches; `first` 1 leaves off the pillar the side before has drawn."""
    for i in range(first, n + 1):
        u = u0 + (u1 - u0) * i / n
        shaft(b, s, u, y, v, h, thick, colour, detail, mat)
        if hard is not None:
            s.box(hard, 'collision', u, y + 1.1, v, thick, 2.2, thick)
    if detail == 0:
        for i in range(n):
            w = (u1 - u0) / n
            cusps(b, s, u0 + i * w + thick * 0.4, u0 + (i + 1) * w - thick * 0.4, y + h, v + thick * 0.2, min(0.55, w * 0.4), colour, mat)


def parapet(b, s, half, out, y, h, colour, detail):
    """A pierced stone balustrade between low posts."""
    s.box(b, 'stone', 0, y + h - 0.05, out, half * 2 + 0.12, 0.1, 0.16, colour)
    if detail == 2:
        s.box(b, 'stone', 0, y + h / 2, out, half * 2, h, 0.06, colour, skip=('top', 'bottom'))
        return
    s.box(b, 'stone', 0, y + h / 2 - 0.04, out, half * 2, h - 0.08, 0.08, colour, skip=('top', 'bottom', 'left', 'right'))
    if detail == 0:  # carved panels, each round a small dark opening
        k = max(1, round(half * 2 / 0.35))
        for i in range(k):
            u = -half + (i + 0.5) * 2 * half / k
            for f in (s, None):
                x = [(u - 0.1, y + 0.14), (u + 0.1, y + 0.14), (u + 0.1, y + h - 0.2), (u - 0.1, y + h - 0.2)]
                v = out + (0.045 if f else -0.045)
                b.face('stone', [s.at(a, e, v) for a, e in (x if f else x[::-1])], GREY_DEEP if colour == GREY else '#6f6350')
    n = max(1, round(half * 2 / 1.4))
    for i in range(n + 1):
        s.box(b, 'stone', -half + i * 2 * half / n, y + h / 2 + 0.03, out, 0.17, h + 0.08, 0.2, colour, skip=('bottom',))


def eaves(b, s, hw, hd, y, colour, detail, grow=(0.1, 0.34, 0.2), teeth=True):
    """The moulded stone cornice that sheds rain off a storey: 0.5 m high."""
    for g, low, tall in zip(grow, (0.0, 0.2, 0.34), (0.2, 0.14, 0.16)):
        s.box(b, 'stone', 0, y + low + tall / 2, 0, (hw + g) * 2, tall, (hd + g) * 2, colour)
    if teeth and detail == 0:
        for _, q, half, out in sides(s, hw, hd):
            n = int(half * 2 / 0.42)
            for i in range(n):
                q.box(b, 'stone', -half + (i + 0.5) * 2 * half / n, y + 0.12, out + 0.2, 0.14, 0.16, 0.2, colour, skip=('back', 'top'))


def chhatri(b, s, u, v, y, size, h, kind, detail, colour, turn=0.0, k=1.0):
    """A pillared stone pavilion on an upper storey, under a ribbed dome or a peaked roof, with its gilt pinnacle."""
    t = Spot(*[s.at(u, 0, v)[i] for i in (0, 2)], s.yaw + turn, s.base)
    e = size / 2 - 0.1
    if detail == 2:
        t.box(b, 'stone', 0, y + h / 2, 0, size * 0.8, h, size * 0.8, colour, skip=('top', 'bottom'))
    else:
        for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            t.box(b, 'stone', a * e, y + h / 2, c * e, 0.15 * k, h, 0.15 * k, colour, skip=('top', 'bottom'))
            if detail == 0:
                t.box(b, 'stone', a * e, y + 0.1, c * e, 0.23 * k, 0.2, 0.23 * k, colour, skip=('bottom',))
                t.box(b, 'stone', a * e, y + h - 0.2, c * e, 0.24 * k, 0.1, 0.24 * k, colour)
        if detail == 0:
            for q in range(4):
                cusps(b, t.turned(q), -e + 0.07, e - 0.07, y + h, e, 0.34 * k, colour, 'stone', 5)
    y += h
    for g, low, tall in ((0.04, 0, 0.16), (0.24 * k, 0.16, 0.1), (0.1, 0.26, 0.14)):
        if detail == 2 and low != 0.16 or detail == 1 and low == 0:
            continue
        t.box(b, 'stone', 0, y + low + tall / 2, 0, size + g * 2, tall, size + g * 2, colour)
    y += 0.4
    r = size / 2
    if kind == 'dome':
        prof = [(1.0, 0), (1.04, 0.12), (1.0, 0.34), (0.8, 0.62), (0.5, 0.82), (0.3, 0.88), (0.42, 0.98), (0.2, 1.08)]
        ribbed(b, 'stone', t.at(0, y, 0), [(q * r, m * r) for q, m in prof], (9, 5, 3)[detail], 0.08 if detail == 0 else 0, colour)
        y += 1.04 * r
    else:
        for q, low in ((0.98, 0), (0.78, 0.24), (0.56, 0.48)):
            t.box(b, 'stone', 0, y + (low + 0.13) * r, 0, q * size, 0.26 * r, q * size, colour, skip=('bottom',))
            if detail == 0:
                t.box(b, 'stone', 0, y + (low + 0.2) * r, 0, q * size + 0.12, 0.05, q * size + 0.12, colour)
        ribbed(b, 'stone', t.at(0, y + 0.72 * r, 0), [(q * r, m * r) for q, m in ((0.42, 0), (0.5, 0.14), (0.38, 0.32), (0.16, 0.46))], (8, 5, 3)[detail], 0.08 if detail == 0 else 0, colour)
        y += 1.14 * r
    return t.at(0, y, 0)


def ribbed(b, mat, at, profile, ribs, deep, colour, square=0):
    """A turned shape with rounded ribs up it; `square` draws the round out towards a square."""
    n = ribs * 2 if deep else ribs * 2
    turn = 0.0
    def ring(r, h):
        out = []
        for k in range(n):
            a = -k * math.tau / n + turn
            q = r * (1 - (deep if k % 2 else 0))
            if square:
                q *= (abs(math.cos(a)) ** square + abs(math.sin(a)) ** square) ** (-1 / square)
            out.append((q * math.cos(a), h, q * math.sin(a)))
        return out
    place = at if callable(at) else (lambda x, y, z: (at[0] + x, at[1] + y, at[2] + z))
    last = None
    for r, h in profile:
        now = [place(*p) for p in ring(r, h)]
        if last:
            for k in range(n):
                j = (k + 1) % n
                b.face(mat, [last[k], last[j], now[j], now[k]], colour)
        last = now


def stairs(b, hard, s, wide, fronts, slope, detail, colour, mat='stone'):
    climb(b, hard, s, wide, fronts, slope, detail, mat=mat, colour=colour, rail=False)
    # Low stone cheeks beside the steps.
    top = fronts[-1][1]
    back = max(v - max(0, top - y - 0.12) / slope for v, y in fronts)
    foot = back + top / slope
    for side in (-1, 1):
        u = side * (wide / 2 + 0.14)
        p = [s.at(u, -0.2, foot + 0.1), s.at(u, -0.2, back), s.at(u, top + 0.06, back), s.at(u, 0.18, foot + 0.1)]
        for off, order in ((-0.13, 1), (0.13, -1)):
            q = [(x + s.u[0] * off, y, z + s.u[1] * off) for x, y, z in p]
            b.face('stone', q[::-order], colour)
        beam(b, 'stone', s.at(u, 0.12, foot + 0.1), s.at(u, top, back), 0.28, colour)
    return foot


# ---- the temples, from the north ----------------------------------------------------------------------

def bhimsen(b, hard, shapes, ground, detail):
    """Bhimsen, the traders' god: brick, with a gilt balcony over the front, three roofs, the topmost of gilt
    copper with a banner hanging from it, and a lion on a pillar before it."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['bhimsen']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    terrace(b, hard, s, w, d, -0.5, 0.4, detail, lip='#e2c3ae')
    hw, hd = 4.3, 4.3
    storeys(b, hard, s, [(hw, hd, 0.4, 6.0, 6.3, 6.3, 2.35), (3.0, 3.0, 8.2, 9.5, 4.5, 4.5, 1.75), (1.95, 1.95, 11.1, 12.2, 3.15, 3.15, 1.6)], detail, 0.8, top_mat='gilt')
    f = Spot(*s.at(0, 0, 0)[::2], s.yaw, s.base)
    door(b, f, 0.55, hd, 1.5, 2.0, detail)
    for side, q, half, out in sides(s, hw, hd):
        q.box(b, 'wood', 0, 3.25, out + 0.1, half * 2 + 0.3, 0.26, 0.24, OAK)
        for u in (-2.9, 2.9) if side == 0 else (-2.6, 0, 2.6):
            window(b, q, u, 1.35, out, 0.8, 1.0, detail)
        # The first floor: a band of carved bays, gilt on the front.
        gold = side == 0
        mat, colour, dark = ('gilt', GILT, GOLD_DARK) if gold else ('wood', CARVED, OAK_DARK)
        wide = 6.2 if gold else 4.4
        q.box(b, mat, 0, 3.75, out + 0.34, wide, 0.55, 0.62, colour, skip=('back',))
        q.box(b, mat, 0, 3.46, out + 0.4, wide + 0.3, 0.12, 0.74, dark, skip=('back',))
        n = 5 if gold else 3
        for i in range(n):
            u = -wide / 2 + (i + 0.5) * wide / n
            arched(b, q, u, 4.12, out + 0.42, wide / n * 0.6, 1.05, detail, frame=OAK)
            if detail == 0:
                q.box(b, mat, u, 3.76, out + 0.66, wide / n * 0.7, 0.36, 0.05, dark, skip=('back',))
        if detail < 2:
            for i in range(n + 1):
                q.box(b, mat, -wide / 2 + i * wide / n, 4.65, out + 0.5, 0.14, 1.25, 0.16, colour, skip=('top', 'bottom'))
            q.box(b, mat, 0, 5.3, out + 0.42, wide + 0.2, 0.16, 0.5, dark, skip=('back',))
            for u in (-wide / 2, wide / 2):
                q.box(b, mat, u, 4.65, out + 0.2, 0.08, 1.25, 0.5, colour)
    if detail < 2:  # the long metal banners from the pinnacle
        for u in (-0.5, 0.35):
            a, e = s.at(u, 13.7, 0.5), s.at(u * 1.4, 7.2, 5.4)
            mid = s.at(u * 1.2, 10.0, 3.7)
            for p, q in ((a, mid), (mid, e)):
                beam(b, 'gilt', p, q, 0.12, GILT)
    # Pillar of the lion.
    p = s.at(-4.3, 0, hd + 4.4)
    t = Spot(p[0], p[2], s.yaw + math.pi, ground(p[0], p[2]))
    pillar(b, hard, t, 5.0, 0.42, detail, STONE)
    if detail == 0:
        lion(b, t, 0, 6.05, 0, 0.7)


def pillar(b, hard, t, h, thick, detail, colour, foot=1.5):
    """A square stone pillar on a stepped foot, its head a lotus; the top is at h + 1.05."""
    t.box(b, 'stone', 0, 0.05, 0, foot, 0.4, foot, colour, skip=('bottom',))
    t.box(b, 'stone', 0, 0.36, 0, foot * 0.68, 0.24, foot * 0.68, colour, skip=('bottom',))
    t.box(b, 'stone', 0, 0.4 + h / 2, 0, thick, h, thick, colour, skip=('bottom', 'top'))
    if detail < 2:
        t.box(b, 'stone', 0, 0.95, 0, thick * 1.2, 0.9, thick * 1.2, colour, skip=('bottom',))
        for y in (h * 0.55, h * 0.8, h * 0.95):
            t.box(b, 'stone', 0, y, 0, thick * 1.14, 0.1, thick * 1.14, colour)
    n = (16, 8, 6)[detail]
    k = thick
    lathe(b, 'stone', t.at(0, h + 0.35, 0), [(0.62 * k, 0), (0.85 * k, 0.1), (0.7 * k, 0.18), (1.25 * k, 0.36), (1.35 * k, 0.5), (1.1 * k, 0.6), (0.8 * k, 0.7), (0, 0.7)], n, colour)
    if detail == 0:
        for i in range(10):
            a = i * math.tau / 10
            ball(b, 'stone', t.at(1.16 * k * math.cos(a), h + 0.8, 1.16 * k * math.sin(a)), (0.24 * k, 0.16, 0.24 * k), colour, 0, 2)
    if hard is not None:
        t.box(hard, 'collision', 0, 0.2, 0, foot, 0.6, foot)
        t.box(hard, 'collision', 0, 2.5, 0, thick, 5, thick)


def viswanath(b, hard, shapes, ground, detail):
    """Vishwanath (1627): the Shiva temple guarded by two stone elephants with their riders, a gallery of
    carved pillars round the sanctum and two roofs with red valances."""
    # The mapped base with the bay of its elephants left out.
    ring = [tuple(shapes['viswanath_base'][i]) for i in (8, 9, 10, 11)]
    c, yaw, w, d = fit(ring, EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    stage(b, hard, s, w, d, -0.5, 0.75, STONE_DARK, detail)
    s.box(b, 'oldbrick', 0, 0.36, 0, w - 0.1, 0.56, d - 0.1, '#e8d6cc', skip=('top', 'bottom'))
    terrace(b, hard, s, w - 1.6, d - 1.6, 0.75, 1.45, detail, lip=STONE)
    terrace(b, hard, s, w - 2.9, d - 2.9, 1.45, 1.75, detail, lip=STONE, courses=False)
    top, half = 1.75, 3.75
    stairs(b, hard, s, 1.7, [(d / 2, 0.75), (d / 2 - 0.8, 1.45), (d / 2 - 1.45, 1.75)], 0.75, detail, STONE)
    walls(b, hard, s, 2.35, 2.35, top, 4.6, detail)
    for side, q, a, out in sides(s, half, half):
        arches(b, q, -half, half, top, out, 2.55, 5, detail, CARVED, 0.3, 'wood', hard, first=1)
        q.box(b, 'wood', 0, top + 2.7, out, half * 2 + 0.5, 0.3, 0.4, OAK_DARK)
        q.box(b, 'wood', 0, top + 2.95, out + 0.08, half * 2 + 0.6, 0.2, 0.46, CARVED)
        door(b, Spot(*q.at(0, 0, 0)[::2], q.yaw, q.base), top + 0.1, 2.35, 1.1, 1.75, detail, crest=('wood', CARVED))
    storeys(b, None, s, [(half, half, 4.75, 6.6, 5.5, 5.5, 2.15), (2.3, 2.3, 8.6, 10.2, 3.85, 3.85, 2.5)], detail, 0.85, valance=RED)
    for side in (-1, 1):
        u, v = side * 1.95, d / 2 + 0.35
        block(b, s, u, -0.3, v, 1.35, 1.15, 2.3, colour=STONE)
        elephant(b, s, u, 0.85, v, 1.1, detail, STONE)
        if detail < 2:  # the rider
            lathe(b, 'stone', s.at(u, 2.5, v - 0.1), [(0.3, 0), (0.28, 0.2), (0.17, 0.4), (0.24, 0.72), (0.22, 0.84), (0.08, 0.9), (0.08, 0.96)], 10 - detail * 4, STONE)
            ball(b, 'stone', s.at(u, 3.6, v - 0.06), (0.14, 0.17, 0.15), STONE, s.yaw, detail)
            lathe(b, 'stone', s.at(u, 3.68, v - 0.08), [(0.17, 0), (0.18, 0.08), (0.1, 0.17), (0.03, 0.27)], 8, STONE_DARK)
            for a in (-1, 1):
                limb(b, 'stone', s.at(u + a * 0.22, 3.24, v - 0.1), s.at(u + a * 0.3, 2.95, v + 0.12), 0.07, 0.06, STONE)
                limb(b, 'stone', s.at(u + a * 0.3, 2.95, v + 0.12), s.at(u + a * 0.12, 2.98, v + 0.36), 0.06, 0.05, STONE)
                limb(b, 'stone', s.at(u + a * 0.2, 2.6, v), s.at(u + a * 0.46, 2.2, v + 0.35), 0.12, 0.08, STONE)
        if hard is not None:
            s.box(hard, 'collision', u, 1.2, v, 1.35, 3.0, 2.3)


def krishna(b, hard, shapes, ground, detail):
    """Krishna Mandir (1637): all of stone. A gallery of pillars on a stepped plinth, two storeys of eight
    pavilions each above it, and the ribbed spire; twenty-one gilt pinnacles."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['krishna']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    col = GREY
    steps = ((w, 0.6), (w - 1.5, 1.2), (w - 2.7, 1.8), (w - 3.4, 2.1))
    y = -0.5
    for k, (q, top) in enumerate(steps):
        stage(b, hard, s, q, q + d - w, y, top, col, detail, fret=k in (1, 2))
        y = top
    foot = stairs(b, hard, s, 1.9, [((q + d - w) / 2, top) for q, top in steps], 0.72, detail, GREY)
    for k, (q, top) in enumerate(steps[:3]):  # beasts in pairs up the steps
        v = (q + d - w) / 2 - 0.4 if k else foot + 0.2
        for side in (-1, 1):
            level = top if k else 0.0
            u = side * 1.62
            block(b, s, u, level - 0.1, v, 0.85, 0.42, 1.15, colour=GREY)
            if detail == 0:
                lion(b, s, u, level + 0.3, v, (1.05, 0.85, 0.7)[k])
            if hard is not None:
                s.box(hard, 'collision', u, level + 0.7, v, 0.85, 1.6, 1.15)
    # The gallery: eight pillars to a side.
    half, tall = 4.8, 2.25
    core = 3.5
    s.box(b, 'stone', 0, y + 1.3, 0, core * 2, 2.6, core * 2, GREY_DARK, skip=('top', 'bottom'))
    if hard is not None:
        s.box(hard, 'collision', 0, y + 1.3, 0, core * 2, 2.6, core * 2)
    for _, q, a, out in sides(s, half, half):
        arches(b, q, -half, half, y, half, tall, 7, detail, col, 0.25, hard=hard, first=1)
        if detail < 2:
            for u in (-2.6, -1.4, 0, 1.4, 2.6):
                big = u == 0
                panel(b, 'dark' if big else 'stone', q, u - 0.42, u + 0.42, y + 0.1, y + (1.9 if big else 1.7), core + 0.03, SHADOW if big else GREY_DEEP)
                q.box(b, 'stone', u, y + 2.0, core + 0.06, 1.05, 0.14, 0.12, col)
    y += tall
    s.box(b, 'stone', 0, y + 0.05, 0, half * 2 + 0.2, 0.3, half * 2 + 0.2, col)
    # The frieze of the Mahabharata runs round under the cornice.
    if detail == 0:
        for _, q, a, out in sides(s, half + 0.1, half + 0.1):
            for i in range(24):
                u = -half + (i + 0.5) * half * 2 / 24
                q.box(b, 'stone', u, y + 0.08, out + 0.03, 0.2, 0.2 + 0.05 * chance(i, 3), 0.07, GREY_DARK, skip=('back', 'top', 'bottom'))
    eaves(b, s, half, half, y + 0.2, col, detail, grow=(0.16, 0.5, 0.36))
    y += 0.7
    for _, q, a, out in sides(s, half + 0.24, half + 0.24):
        parapet(b, q, a, out, y, 0.6, col, detail)
    # Two storeys of pavilions, on the corners and the middle of each side; between them a shaded walk.
    for k, (core, at, size, mid, msize, h, deck) in enumerate(((3.0, 3.85, 1.95, 4.1, 1.7, 1.85, 4.05), (2.3, 2.75, 1.6, 2.95, 1.45, 1.65, 2.95))):
        s.box(b, 'stone', 0, y + h / 2, 0, core * 2, h, core * 2, GREY_DEEP, skip=('top', 'bottom'))
        for side, q, a, out in sides(s, core, core):
            if detail < 2:
                for u in (-0.55, 0.55):
                    x = u * core
                    panel(b, 'dark', q, x - 0.36, x + 0.36, y + 0.05, y + h - 0.35, core + 0.02, SHADOW)
                for u in (-1, 1):
                    shaft(b, q, u * (at + mid) * 0.235, y, at - size / 2 + 0.45, h, 0.17, col, max(1, detail))
            top = chhatri(b, q, 0, mid, y, msize, h, 'peak', detail, col)
            finial(b, top, 0.36, sides=(8, 5, 4)[detail])
            top = chhatri(b, q, at, at, y, size, h, 'dome', detail, col)
            finial(b, top, 0.4, sides=(8, 5, 4)[detail])
        eaves(b, s, deck - 0.3, deck - 0.3, y + h, GREY, detail, grow=(0.1, 0.3, 0.16), teeth=False)
        y += h + 0.5
        if k == 0:
            for _, q, a, out in sides(s, 3.55, 3.55):
                parapet(b, q, a, out, y, 0.45, col, detail)
    # The spire: a stepped foot, four porches, a lion on each corner.
    r = 1.95
    s.box(b, 'stone', 0, y + 0.25, 0, r * 2.35, 0.5, r * 2.35, col, skip=('bottom',))
    s.box(b, 'stone', 0, y + 0.62, 0, r * 2.15, 0.3, r * 2.15, col, skip=('bottom',))
    for side in range(4):
        q = s.turned(side)
        top = chhatri(b, q, 0, r + 0.2, y + 0.5, 1.25, 1.05, 'peak', detail, col, k=0.9)
        finial(b, top, 0.34, sides=(8, 5, 4)[detail])
        if detail < 2:
            beast(b, Spot(*q.at(r + 0.05, 0, r + 0.05)[::2], q.yaw + math.pi / 4, q.base), 0, y + 0.5, 0, 0.62, max(1, detail), colour=GREY)
    y += 0.7
    tower(b, s, y, 5.3, r, col, detail, ribs=(18, 10, 5)[detail], square=5)
    y += 5.3
    for g, low, tall in ((1.0, 0, 0.14), (1.16, 0.14, 0.14), (0.86, 0.28, 0.3)):
        s.box(b, 'stone', 0, y + low + tall / 2, 0, g * 2, tall, g * 2, col)
    if detail == 0:  # faces looking out over the four sides
        for side in range(4):
            q = s.turned(side)
            ball(b, 'stone', q.at(0, y + 0.62, 0.95), (0.3, 0.32, 0.16), col, q.yaw, 0)
            for u in (-1, 1):
                ball(b, 'stone', q.at(u * 0.92, y + 0.55, 0.92), (0.16, 0.34, 0.16), col, q.yaw, 1)
    ribbed(b, 'stone', s.at(0, y + 0.58, 0), [(0.9, 0), (1.0, 0.16), (0.72, 0.34), (0.82, 0.46), (0.6, 0.62), (0.66, 0.74), (0.4, 0.86)], (12, 7, 4)[detail], 0.07 if detail == 0 else 0, col)
    y += 1.4
    lathe(b, 'gilt', s.at(0, y, 0), [(0.5, 0), (0.62, 0.12), (0.4, 0.26), (0.56, 0.5), (0.5, 0.74), (0.26, 0.92), (0.34, 1.1), (0.24, 1.3), (0.1, 1.42), (0.16, 1.58), (0.03, 1.9), (0, 1.95)], (12, 8, 5)[detail])
    if detail < 2:  # the little flag beside it
        limb(b, 'metal', s.at(0.55, y - 0.3, 0), s.at(0.55, y + 1.6, 0), 0.03, 0.03, '#6b5a35', 4)
        for order in (1, -1):
            b.face('gilt', [s.at(0.55, y + 1.0, 0), s.at(1.1, y + 1.25, 0), s.at(0.55, y + 1.5, 0)][::order], GOLD_DARK)
    garuda(b, hard, ground, s, detail)
    # The low timber rail before the pillar, where the pigeons are fed.
    p = Spot(-3936.7, 1813.1, yaw, 0)
    if detail < 2:
        ends = [(-3.2, 0.9), (0.0, 0.9), (3.2, 0.9), (3.2, 5.2), (0.0, 5.2), (-3.2, 5.2)]
        posts = [p.at(u, 0, v)[::2] for u, v in ends]
        for i, (x, z) in enumerate(posts):
            q = Spot(x, z, yaw, ground(x, z))
            q.box(b, 'stone', 0, 0.5, 0, 0.17, 1.1, 0.17, GREY_DEEP, skip=('bottom',))
            e = posts[(i + 1) % 6]
            if i != 1 and i != 0:  # open towards Garuda
                beam(b, 'paint', (x, q.base + 0.8, z), (e[0], ground(*e) + 0.8, e[1]), 0.12, '#3d2c22')
            if hard is not None:
                q.box(hard, 'collision', 0, 0.5, 0, 0.17, 1.1, 0.17)


def tower(b, s, y, h, r, colour, detail, ribs, square, top=0.52):
    n = (11, 6, 3)[detail]
    prof = [(r * (top + (1 - top) * (1 - (k / n) ** 2.3) ** 0.8), h * k / n) for k in range(n + 1)]
    ribbed(b, 'stone', lambda x, up, z: s.at(x, y + up, z), prof, ribs, 0.075 if detail < 2 else 0, colour, square)


def garuda(b, hard, ground, temple, detail):
    """Garuda kneeling on his pillar with folded hands, before Krishna's door."""
    x, z = -3936.7, 1813.1
    t = Spot(x, z, temple.yaw + math.pi, ground(x, z))
    h = 7.0
    pillar(b, hard, t, h, 0.62, detail, STONE_DARK, 1.9)
    y, gold = h + 1.05, '#c2a262'
    ball(b, 'metal', t.at(0, y + 0.35, 0), (0.5, 0.38, 0.5), '#6f6250', t.yaw, detail)
    ball(b, 'gilt', t.at(0, y + 1.0, -0.05), (0.36, 0.55, 0.3), gold, t.yaw, detail)
    ball(b, 'metal', t.at(0, y + 1.78, 0.02), (0.22, 0.27, 0.23), '#7d6c50', t.yaw, detail)
    if detail < 2:
        lathe(b, 'gilt', t.at(0, y + 1.9, -0.02), [(0.24, 0), (0.26, 0.08), (0.12, 0.24), (0.02, 0.36)], 8, gold)
        for a in (-1, 1):
            limb(b, 'metal', t.at(a * 0.3, y + 0.3, 0.1), t.at(a * 0.34, y + 0.18, 0.62), 0.16, 0.12, '#6f6250')
            limb(b, 'metal', t.at(a * 0.36, y + 1.35, 0.05), t.at(a * 0.05, y + 1.15, 0.45), 0.1, 0.06, '#7d6c50')
            # wings folded down his back like a cloak
            wing = [t.at(a * 0.12, y + 1.55, -0.28), t.at(a * 0.62, y + 1.35, -0.12), t.at(a * 0.86, y + 0.35, -0.3), t.at(a * 0.45, y + 0.15, -0.5), t.at(a * 0.1, y + 0.5, -0.45)]
            b.face('gilt', wing, gold)
            b.face('gilt', wing[::-1], gold)
            if detail == 0:
                for k in range(4):
                    beam(b, 'gilt', t.at(a * (0.2 + k * 0.13), y + 1.42 - k * 0.05, -0.27), t.at(a * (0.3 + k * 0.16), y + 0.3, -0.42 + k * 0.03), 0.06, GOLD_DARK)


def narayan(b, hard, shapes, ground, detail):
    """Jagannarayan or Char Narayan (1565), rebuilt after its fall in 2015: brick on two low steps, a carved
    triple door, two roofs, and a pair of stone lions at the stairs."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['narayan']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    terrace(b, hard, s, w, d, -0.5, 0.95, detail, lip=STONE)
    terrace(b, hard, s, w - 2.6, d - 2.6, 0.95, 1.4, detail, lip=STONE, courses=False)
    stairs(b, hard, s, 1.7, [(d / 2, 0.95), (d / 2 - 1.3, 1.4)], 0.7, detail, STONE)
    hw = 2.95
    storeys(b, hard, s, [(hw, hw, 1.4, 6.1, 5.35, 5.35, 2.0), (1.95, 1.95, 7.75, 10.1, 3.25, 3.25, 2.1)], detail, 0.7, screens=False)
    for side, q, half, out in sides(s, hw, hw):
        for u in (-1.35, 0, 1.35):
            t = Spot(*q.at(u, 0, 0)[::2], q.yaw, q.base)
            door(b, t, 1.5, out, 0.8, 1.6, detail, crest=('wood', CARVED))
        q.box(b, 'wood', 0, 3.9, out + 0.09, half * 2 + 0.2, 0.2, 0.2, CARVED)
        q.box(b, 'wood', 0, 4.12, out + 0.14, half * 2 + 0.36, 0.14, 0.3, OAK_DARK, skip=('back',))
        for u in (-1.6, 0, 1.6):
            window(b, q, u, 4.45, out, 0.85, 0.6, detail)
        # Between the roofs a tall band of carved timber: a rail on a moulding, and three screens behind the struts.
        q.box(b, 'wood', 0, 8.2, 1.95 + 0.16, 4.2, 0.16, 0.34, OAK_DARK, skip=('back',))
        q.box(b, 'wood', 0, 8.45, 1.95 + 0.12, 4.1, 0.36, 0.2, CARVED, skip=('back',))
        for u in (-1.25, 0, 1.25):
            screen(b, q, u, 8.72, 0.85, 1.0, detail, arched=u == 0, out=1.95)
        q.box(b, 'stone', 0, 1.52, out + 0.12, half * 2 + 0.3, 0.24, 0.26, STONE)
    for side in (-1, 1):
        block(b, s, side * 1.6, -0.3, d / 2 - 0.05, 1.0, 1.35, 1.5, colour=STONE)
        if detail == 0:
            lion(b, s, side * 1.6, 1.05, d / 2 - 0.05, 1.15)
        if hard is not None:
            s.box(hard, 'collision', side * 1.6, 1.1, d / 2, 1.0, 2.6, 1.5)


def small_narayan(b, hard, shapes, ground, detail):
    """The little whitewashed Narayan shrine on its steps."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['small_narayan']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    white, line = '#e9e2d2', '#c9a45a'
    y = -0.5
    for q, top in ((w, 0.5), (w - 1.0, 0.95), (w - 1.6, 1.4)):
        s.box(b, 'render', 0, (y + top) / 2, 0, q, top - y, q, '#cfbf9e', skip=('bottom',))
        y = top
    if hard is not None:
        s.box(hard, 'collision', 0, 1.6, 0, w - 0.6, 3.6, w - 0.6)
    h = 1.05
    s.box(b, 'render', 0, y + 1.0, 0, h * 2, 2.0, h * 2, white, skip=('bottom', 'top'))
    for _, q, half, out in sides(s, h, h):
        panel(b, 'dark', q, -0.38, 0.38, y + 0.1, y + 1.5, out + 0.02, SHADOW)
        if detail < 2:
            for u in (-0.47, 0.47):
                q.box(b, 'render', u, y + 0.8, out + 0.04, 0.12, 1.5, 0.08, line, skip=('back',))
            q.box(b, 'render', 0, y + 1.62, out + 0.05, 1.3, 0.14, 0.1, line, skip=('back',))
    y += 2.0
    for g, low, tall in ((1.2, 0, 0.14), (1.36, 0.14, 0.12), (1.12, 0.26, 0.24), (0.9, 0.5, 0.3), (0.68, 0.8, 0.34), (0.46, 1.14, 0.4), (0.3, 1.54, 0.3)):
        s.box(b, 'render', 0, y + low + tall / 2, 0, g * 2, tall, g * 2, white, skip=('bottom',))
    finial(b, s.at(0, y + 1.82, 0), 0.36)


def harishankar(b, hard, shapes, ground, detail):
    """Hari Shankar (1705), up again since 2020: an open gallery of carved pillars on three steps of brick,
    three roofs, two kneeling stone elephants at the stairs."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['harishankar']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    steps = ((w, 1.0), (w - 0.85, 1.6), (w - 2.0, 2.15), (w - 2.7, 2.45))
    y = -0.5
    for k, (q, top) in enumerate(steps):
        terrace(b, hard, s, q, q, y, top, detail, 'oldbrick' if k < 3 else 'stone', STONE, courses=k == 0)
        y = top
    foot = stairs(b, hard, s, 1.5, [(q / 2, top) for q, top in steps], 0.8, detail, STONE)
    half = 3.0
    walls(b, hard, s, 1.75, 1.75, y, 3.2, detail)
    for side, q, a, out in sides(s, half, half):
        arches(b, q, -half, half, y, half, 2.5, 4, detail, CARVED, 0.3, 'wood', hard, first=1)
        q.box(b, 'wood', 0, y + 2.64, half, half * 2 + 0.5, 0.28, 0.4, OAK_DARK)
        q.box(b, 'wood', 0, y + 2.88, half + 0.08, half * 2 + 0.6, 0.2, 0.46, CARVED)
        door(b, q, y + 0.1, 1.75, 0.95, 1.7, detail, crest=('wood', CARVED))
    storeys(b, None, s, [(half, half, 5.2, 6.85, 5.0, 5.0, 1.8), (2.45, 2.45, 8.5, 9.75, 3.9, 3.9, 1.5), (1.55, 1.55, 11.1, 12.2, 2.75, 2.75, 1.65)], detail, 0.7)
    for side in (-1, 1):
        u, v = side * 1.6, foot - 0.4
        block(b, s, u, -0.3, v, 1.1, 1.25, 1.9, colour=STONE)
        kneeling(b, s, u, 0.95, v, 0.8, detail)
        if hard is not None:
            s.box(hard, 'collision', u, 0.9, v, 1.1, 2.4, 1.9)


def kneeling(b, s, u, y, v, k, detail):
    """An elephant lying down with its trunk curled in."""
    at = lambda a, h, c: s.at(u + a * k, y + h * k, v + c * k)
    ball(b, 'stone', at(0, 0.5, -0.2), (0.48 * k, 0.5 * k, 0.85 * k), STONE, s.yaw, detail)
    ball(b, 'stone', at(0, 0.62, 0.62), (0.34 * k, 0.42 * k, 0.36 * k), STONE, s.yaw, detail)
    if detail < 2:
        limb(b, 'stone', at(0, 0.6, 0.9), at(0, 0.12, 1.08), 0.15 * k, 0.1 * k, STONE)
        limb(b, 'stone', at(0, 0.12, 1.08), at(0.22, 0.1, 0.9), 0.1 * k, 0.07 * k, STONE)
        for a in (-1, 1):
            ball(b, 'stone', at(a * 0.36, 0.62, 0.5), (0.07 * k, 0.32 * k, 0.24 * k), STONE_DARK, s.yaw + a * 0.3, detail)
            ball(b, 'stone', at(a * 0.42, 0.14, 0.45), (0.14 * k, 0.15 * k, 0.4 * k), STONE, s.yaw, detail)
            ball(b, 'stone', at(a * 0.44, 0.18, -0.6), (0.16 * k, 0.2 * k, 0.34 * k), STONE, s.yaw, detail)


def kings_pillar(b, hard, ground, yaw, detail):
    """King Yoganarendra Malla (1694) on his lotus, gilt, a naga's hood over him with a bird on it."""
    x, z = -3941.4, 1846.8
    t = Spot(x, z, yaw, ground(x, z))
    h, gold = 6.6, GILT
    pillar(b, hard, t, h, 0.66, detail, STONE, 1.9)
    y = h + 1.05
    lathe(b, 'gilt', t.at(0, y - 0.35, 0), [(0.7, 0), (1.05, 0.2), (1.1, 0.42), (0.86, 0.5), (0, 0.5)], (14, 8, 6)[detail], '#a98a4a')
    y += 0.15
    ball(b, 'gilt', t.at(0, y + 0.28, 0), (0.42, 0.28, 0.38), gold, t.yaw, detail)
    ball(b, 'gilt', t.at(0, y + 0.75, -0.05), (0.27, 0.42, 0.2), gold, t.yaw, detail)
    ball(b, 'gilt', t.at(0, y + 1.28, 0), (0.16, 0.2, 0.17), gold, t.yaw, detail)
    if detail == 2:
        return
    lathe(b, 'gilt', t.at(0, y + 1.38, 0), [(0.18, 0), (0.2, 0.06), (0.1, 0.18), (0.02, 0.32)], 8, gold)
    for a in (-1, 1):
        limb(b, 'gilt', t.at(a * 0.22, y + 0.24, 0.1), t.at(a * 0.3, y + 0.16, 0.48), 0.15, 0.11, gold)
        limb(b, 'gilt', t.at(a * 0.26, y + 1.0, 0), t.at(a * 0.04, y + 0.86, 0.34), 0.08, 0.05, gold)
    limb(b, 'gilt', t.at(0, y - 0.1, -0.5), t.at(0, y + 1.5, -0.5), 0.12, 0.13, GOLD_DARK)
    limb(b, 'gilt', t.at(0, y + 1.5, -0.5), t.at(0, y + 2.0, -0.12), 0.13, 0.2, GOLD_DARK)
    ball(b, 'gilt', t.at(0, y + 1.9, -0.2), (0.42, 0.34, 0.1), GOLD_DARK, t.yaw, detail, 0.5)
    ball(b, 'gilt', t.at(0, y + 2.28, -0.1), (0.07, 0.08, 0.14), gold, t.yaw, 1)


def taleju_bell(b, hard, shapes, ground, detail):
    """The Taleju bell (1736) between two stone pillars on a high platform, small shops leaning against
    the platform under a skirt of tiles."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['bell']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    hw, hd, h = w / 2 - 1.5, d / 2 - 1.5, 3.7
    s.box(b, 'oldbrick', 0, h / 2 - 0.2, 0, hw * 2, h + 0.3, hd * 2, '#cfc0b2', skip=('bottom', 'top'))
    s.box(b, 'stone', 0, h, 0, hw * 2 + 0.3, 0.26, hd * 2 + 0.3, STONE)
    if hard is not None:
        s.box(hard, 'collision', 0, h / 2, 0, w - 0.5, h, d - 0.5)
    tiled(b, rect(s, w / 2, d / 2), rect(s, hw, hd), s.base + 2.45, s.base + 3.3, detail)
    for side, q, half, out in sides(s, w / 2 - 0.45, d / 2 - 0.45):
        n = max(3, round(half * 2 / 2.4))
        q.box(b, 'stone', 0, 0.02, out - 0.1, half * 2, 0.34, 0.5, STONE_DARK, skip=('bottom', 'back'))
        for i in range(n + 1):
            q.box(b, 'wood', -half + i * 2 * half / n, 1.3, out, 0.16, 2.35, 0.16, OAK, skip=('top', 'bottom'))
        q.box(b, 'wood', 0, 2.3, out, half * 2 + 0.2, 0.18, 0.2, OAK_DARK)
        if detail < 2:
            for i in range(n):  # shop fronts: open, or shuttered
                u = -half + (i + 0.5) * 2 * half / n
                a = half / n - 0.1
                shut = chance(i, side, 4) < 0.35
                panel(b, 'paint' if shut else 'dark', q, u - a, u + a, 0.2, 2.2, out - 0.12, ('#3f6b52', '#7b3b2a', '#4a5a78')[i % 3] if shut else '#2a211b')
                if not shut:
                    wares(b, Spot(*q.at(u, 0, out + 0.05)[::2], q.yaw, q.base), 0.15, min(1.6, a * 1.8), 1, i + side * 3)
                if detail == 0 and side in (0, 1):
                    panel(b, 'paint', q, u - a, u + a, 2.02, 2.24, out + 0.1, ('#d8b023', '#c03a2b', '#2d5f9a')[(i + side) % 3])
    for side in (-1, 1):  # railing posts and the bell's two pillars, across the square's length
        q = s.turned(1)
        q.box(b, 'stone', side * 1.45, h + 2.0, 0, 0.62, 3.8, 0.62, STONE, skip=('bottom',))
        q.box(b, 'stone', side * 1.45, h + 0.35, 0, 0.95, 0.5, 0.95, STONE, skip=('bottom',))
        q.box(b, 'stone', side * 1.45, h + 3.75, 0, 0.85, 0.2, 0.85, STONE)
    q = s.turned(1)
    q.box(b, 'wood', 0, h + 3.45, 0, 2.6, 0.3, 0.34, OAK_DARK)
    lathe(b, 'metal', s.at(0, h + 1.2, 0), [(0.92, 0), (0.8, 0.16), (0.68, 0.45), (0.62, 1.2), (0.42, 1.65), (0.14, 1.78), (0.1, 2.15)], (16, 10, 6)[detail], '#6d5c3a')
    y = h + 4.05
    props(b, wall_faces(q, 1.7, 0.5), y, 0.7, max(1, detail), drop=0.6)
    tiled(b, rect(q, 2.5, 1.35), rect(q, 0.75, 0.16), s.base + y, s.base + y + 0.95, detail, 'gilt', '#a88b4a', tips=0.4, bells=True)
    for u in (-0.55, 0, 0.55):
        finial(b, q.at(u, y + 0.95, 0), 0.6 if u == 0 else 0.36, sides=(8, 5, 4)[detail])


def chyasin(b, hard, shapes, ground, detail):
    """Chyasin Dega (1723), the eight-sided stone temple of Krishna: a gallery of three bays to a side, a
    storey of domed pavilions, a ring of tall kiosks, and the great ribbed bell of its spire."""
    ring = shapes['chyasin']
    c = (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))
    base = ground(*c)
    # The mapped east face looks along the square's own axis.
    yaw = fit([tuple(p) for p in shapes['harishankar']], EAST)[1]
    flat, edge = math.cos(math.pi / 8), math.sin(math.pi / 8)
    faces = [Spot(c[0], c[1], yaw + k * math.pi / 4, base) for k in range(8)]
    turn = yaw - math.pi / 2 + math.pi / 8
    col = SAND

    def drum(mat, r0, y0, r1, y1, colour, lid=False):
        low, high = octagon(c, r0, turn), octagon(c, r1, turn)
        for i in range(8):
            j = (i + 1) % 8
            b.face(mat, [(low[i][0], base + y0, low[i][1]), (low[j][0], base + y0, low[j][1]), (high[j][0], base + y1, high[j][1]), (high[i][0], base + y1, high[i][1])], colour)
        if lid:
            b.face(mat, [(p[0], base + y1, p[1]) for p in high], colour)

    y = -0.5
    fronts = []
    for r, top in ((5.75, 0.6), (5.2, 1.15), (4.7, 1.65)):
        drum('stone', r - 0.08, y, r - 0.08, top - 0.16, SAND_DARK)
        drum('stone', r, top - 0.18, r, top, col, True)
        if detail == 0:
            drum('stone', r, y, r, y + 0.62 if y < 0 else y + 0.16, col)
        if hard is not None:
            low = octagon(c, r, turn)
            for i in range(8):
                p, q = low[i], low[(i + 1) % 8]
                hard.face('collision', [(p[0], base + y, p[1]), (q[0], base + y, q[1]), (q[0], base + top, q[1]), (p[0], base + top, p[1])])
            hard.face('collision', [(p[0], base + top, p[1]) for p in low])
        fronts.append((r * flat, top))
        y = top
    foot = stairs(b, hard, faces[0], 1.5, fronts, 0.72, detail, col)
    r, tall = 4.25, 2.3
    drum('stone', 2.7, y, 2.7, y + tall + 0.3, SAND_DARK)
    if hard is not None:
        faces[0].box(hard, 'collision', 0, y + 1.3, 0, 4.6, 2.6, 4.6)
    for k, q in enumerate(faces):
        arches(b, q, -r * edge, r * edge, y, r * flat, tall, 3, detail, col, 0.22, hard=hard, first=1)
        if detail < 2:
            panel(b, 'dark' if k % 2 == 0 else 'stone', q, -0.42, 0.42, y + 0.05, y + 1.8, 2.7 * flat + 0.03, SHADOW if k % 2 == 0 else '#8d7d66')
            q.box(b, 'stone', 0, y + 1.92, 2.7 * flat + 0.05, 1.2, 0.16, 0.12, col)
    y += tall
    drum('stone', r + 0.12, y - 0.08, r + 0.12, y + 0.3, col)
    drum('stone', r + 0.12, y + 0.3, r + 0.62, y + 0.44, col)
    drum('stone', r + 0.62, y + 0.44, r + 0.62, y + 0.56, col)
    drum('stone', r + 0.62, y + 0.56, r + 0.3, y + 0.7, col, True)
    b.face('stone', [(p[0], base + y - 0.08, p[1]) for p in octagon(c, r + 0.12, turn)][::-1], SAND_DARK)
    if detail == 0:
        for q in faces:
            for i in range(8):
                q.box(b, 'stone', (-0.875 + i * 0.25) * r * edge, y + 0.24, (r + 0.12) * flat + 0.12, 0.12, 0.16, 0.26, col, skip=('back', 'top'))
    y += 0.7
    for q in faces:
        parapet(b, q, (r + 0.2) * edge, (r + 0.2) * flat, y, 0.55, col, detail)
    # The upper storey: a domed pavilion on every side, with pillars at the corners between.
    h = 1.75
    drum('stone', 2.45, y, 2.45, y + h + 0.2, SAND_DARK)
    for q in faces:
        top = chhatri(b, q, 0, 3.1, y, 1.5, h, 'dome', detail, col)
        finial(b, top, 0.24, 'stone', col, (6, 5, 4)[detail])
        if detail < 2:
            panel(b, 'dark', q, -0.34, 0.34, y + 0.05, y + h - 0.35, 2.45 * flat + 0.02, SHADOW)
            t = Spot(q.x, q.z, q.yaw + math.pi / 8, q.base)
            shaft(b, t, 0, y, 3.3, h, 0.17, col, detail)
    y += h
    drum('stone', 3.4, y, 3.4, y + 0.16, col)
    drum('stone', 3.4, y + 0.16, 3.72, y + 0.26, col)
    drum('stone', 3.72, y + 0.26, 3.2, y + 0.5, col, True)
    b.face('stone', [(p[0], base + y, p[1]) for p in octagon(c, 3.4, turn)][::-1], SAND_DARK)
    y += 0.5
    # The ring of kiosks on the corners, close against the bell.
    for q in faces:
        t = Spot(q.x, q.z, q.yaw + math.pi / 8, q.base)
        top = chhatri(b, t, 0, 2.62, y, 1.12, 1.15, 'peak', detail, col, k=0.85)
        finial(b, top, 0.3, 'stone', col, (6, 5, 4)[detail])
    n = (22, 12, 6)[detail]
    k = 1.0
    bell = [(2.2, 0), (2.34, 0.7), (2.4, 1.6), (2.36, 2.6), (2.2, 3.5), (1.9, 4.25), (1.5, 4.8), (1.2, 5.05)]
    if detail:
        bell = bell[::2] + bell[-1:]
    ribbed(b, 'stone', (c[0], base + y, c[1]), bell, n, 0.05 if detail < 2 else 0, '#cdbda3')
    y += 5.05
    lathe(b, 'stone', (c[0], base + y, c[1]), [(1.2, 0), (1.42, 0.1), (1.42, 0.22), (1.15, 0.34), (1.0, 0.62), (1.12, 0.74), (0.7, 0.92), (0.78, 1.04), (0.45, 1.2)], (16, 8, 6)[detail], col)
    if detail == 0:
        for q in faces:
            ball(b, 'stone', q.at(0, y + 0.55, 1.05), (0.2, 0.26, 0.14), col, q.yaw, 1)
    lathe(b, 'gilt', (c[0], base + y + 1.15, c[1]), [(0.42, 0), (0.56, 0.14), (0.34, 0.26), (0.5, 0.48), (0.44, 0.7), (0.22, 0.86), (0.32, 1.02), (0.2, 1.2), (0.08, 1.3), (0.13, 1.46), (0, 1.85)], (12, 8, 5)[detail])
    for side in (-1, 1):  # the pair of lions at the stairs
        u, v = side * 1.45, foot - 0.1
        block(b, faces[0], u, -0.3, v, 0.95, 0.85, 1.4, colour=SAND)
        if detail == 0:
            lion(b, faces[0], u, 0.55, v, 1.15)
        if hard is not None:
            faces[0].box(hard, 'collision', u, 0.9, v, 0.95, 2.2, 1.4)


def bhaidega(b, hard, shapes, ground, detail):
    """Bhaidega (1678): the largest of the square's temples, given back its three roofs."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['bhaidega']], EAST)
    c = (-3983.3, 1863.1)  # the middle of its mapped upper steps
    s = Spot(c[0], c[1], yaw, ground(*c))
    y = -0.8
    steps = ((13.2, 0.8), (11.6, 1.5), (10.0, 2.1))
    for q, top in steps:
        terrace(b, hard, s, q, q, y, top, detail, lip='#e2c3ae')
        y = top
    stairs(b, hard, s, 1.9, [(q / 2, top) for q, top in steps], 0.8, detail, STONE)
    walls(b, hard, s, 2.3, 2.3, y, 3.4, detail)
    for side, q, a, out in sides(s, 3.8, 3.8):
        arches(b, q, -3.8, 3.8, y, 3.8, 2.6, 5, detail, CARVED, 0.32, 'wood', hard, first=1)
        q.box(b, 'wood', 0, y + 2.76, 3.8, 8.1, 0.3, 0.42, OAK_DARK)
        door(b, q, y + 0.1, 2.3, 1.1, 1.8, detail, crest=('wood', CARVED))
    storeys(b, None, s, [(3.8, 3.8, 5.0, 6.9, 5.9, 5.9, 2.2), (2.8, 2.8, 8.9, 10.3, 4.4, 4.4, 1.7), (1.8, 1.8, 11.8, 13.0, 3.1, 3.1, 1.9)], detail, 0.85)


# ---- the palace --------------------------------------------------------------------------------------

def face_of(a, c, base):
    """The wall from a to c, as one sees it standing outside with a on the left."""
    return Spot((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, math.atan2(-(c[1] - a[1]), c[0] - a[0]), base), math.dist(a, c)


BRICKS = ('#ffffff', '#e2d4cc', '#fff0e4', '#c8bcb6', '#ffe4d6')


def brickwork(b, hard, s, w, low, high, detail, seed=0, solid=True):
    """A wall in patches of older and newer brick."""
    m = max(1, round(w / 3.4)) if detail == 0 else 1
    bands = [(low, high)] if detail else [(low, min(high, 1.1)), (min(high, 1.1), high)]
    for i in range(m):
        for f, (y0, y1) in enumerate(bands):
            if y1 - y0 > 0.05:
                panel(b, 'brick', s, -w / 2 + i * w / m, -w / 2 + (i + 1) * w / m, y0, y1, 0, '#c9bfb8' if f == 0 and not detail else BRICKS[int(chance(i, f, s.x + seed) * 5)])
    if hard is not None and solid:
        top = min(high, 6)
        hard.face('collision', [s.at(-w / 2, low, 0), s.at(w / 2, low, 0), s.at(w / 2, top, 0), s.at(-w / 2, top, 0)])


def sash(b, s, u, y, w, h, detail, arch=False, tone=FRESH):
    """A carved palace window: screen, jambs and long eared lintels."""
    screen(b, s, u, y, w, h, detail, arched=arch)
    if detail < 2:
        boards(b, s, u, y, w, h, detail, tone)


def broad(b, s, u, y, w, h, detail, tone=FRESH):
    """The larger palace window: frame within frame, long stepped boards above and below, a carved wing on each side."""
    screen(b, s, u, y, w, h, detail)
    if detail == 2:
        return
    boards(b, s, u, y, w + 0.7, h, detail, tone)
    for side in (-1, 1):
        s.box(b, 'wood', u + side * (w / 2 + 0.25), y + h / 2, 0.07, 0.18, h, 0.14, tone[2], skip=('back', 'top', 'bottom'))
        s.box(b, 'wood', u + side * (w / 2 + 0.5), y + h * 0.56, 0.05, 0.34, h * 0.62, 0.1, tone[0], skip=('back',))
        if detail == 0:
            s.box(b, 'wood', u + side * (w / 2 + 0.72), y + h * 0.66, 0.04, 0.2, h * 0.34, 0.08, tone[1], skip=('back',))
            ball(b, 'wood', s.at(u + side * (w / 2 + 0.5), y + h * 0.58, 0.11), (0.1, 0.17, 0.06), tone[3], s.yaw, 1)


def bay(b, s, u, y, w, h, out, n, detail, gilt=False, tone=FRESH):
    """A carved window standing out from the wall in n parts, on a moulded sill; `gilt`: the middle one golden."""
    s.box(b, 'wood', u, y - 0.16, out / 2, w + 0.4, 0.2, out + 0.16, tone[1], skip=('back',))
    s.box(b, 'wood', u, y - 0.38, out / 2 - 0.04, w + 0.1, 0.26, out - 0.05, tone[2], skip=('back',))
    s.box(b, 'wood', u, y + 0.24, out + 0.02, w, 0.6, 0.12, tone[2], skip=('back',))
    s.box(b, 'wood', u, y + h + 0.1, out / 2, w + 0.4, 0.2, out + 0.2, tone[1], skip=('back',))
    for side in (-1, 1):
        s.box(b, 'wood', u + side * w / 2, y + h / 2, out / 2, 0.12, h, out, tone[0], skip=('back',))
    for i in range(n):
        x, wide = u - w / 2 + (i + 0.5) * w / n, w / n
        gold = gilt and i == n // 2
        if gold:
            s.box(b, 'gilt', x, y + h / 2 + 0.05, out + 0.05, wide * 0.96, h + 0.2, 0.14, GOLD_DARK, skip=('back',))
            arc = lambda r, v, cy: [s.at(x + r * math.cos(k * math.pi / 10), cy + r * 1.1 * math.sin(k * math.pi / 10), v) for k in range(11)]
            if detail < 2:
                for side in (-1, 1):
                    s.box(b, 'gilt', x + side * wide * 0.42, y + h / 2, out + 0.16, 0.13, h + 0.1, 0.12, GILT)
                s.box(b, 'gilt', x, y + 0.2, out + 0.18, wide * 1.05, 0.36, 0.2, GILT)
                b.face('gilt', [s.at(x - wide * 0.32, y + 0.4, out + 0.14), s.at(x + wide * 0.32, y + 0.4, out + 0.14)] + arc(wide * 0.32, out + 0.14, y + h * 0.62), GILT)
                ball(b, 'gilt', s.at(x, y + h * 0.5, out + 0.17), (0.13, 0.3, 0.08), GOLD_DARK, s.yaw, detail)
                ball(b, 'gilt', s.at(x, y + h * 0.78, out + 0.17), (0.09, 0.11, 0.07), GOLD_DARK, s.yaw, detail)
                b.face('gilt', arc(min(0.74, wide * 0.46), out + 0.13, y + h * 0.72), GILT)
                for k in range(9 if detail == 0 else 0):  # attendants round the god, and the crest's beads
                    a = k * math.pi / 8
                    ball(b, 'gilt', s.at(x + min(0.71, wide * 0.44) * math.cos(a), y + h * 0.72 + min(0.77, wide * 0.48) * math.sin(a), out + 0.16), (0.06, 0.08, 0.05), GOLD_DARK, s.yaw, 2)
                    ball(b, 'gilt', s.at(x + wide * 0.25 * math.cos(a), y + h * 0.62 + wide * 0.27 * math.sin(a), out + 0.17), (0.05, 0.07, 0.04), GOLD_DARK, s.yaw, 2)
                    if k < 6:
                        ball(b, 'gilt', s.at(x + (k - 2.5) * wide * 0.16, y + 0.24, out + 0.3), (0.08, 0.13, 0.05), GOLD_DARK, s.yaw, 2)
        else:
            screen(b, s, x, y + 0.5, wide * 0.66, h - 0.62, detail, arched=True, out=out)
    if detail < 2:
        for i in range(n + 1):
            s.box(b, 'wood', u - w / 2 + i * w / n, y + h / 2 + 0.2, out + 0.07, 0.12, h - 0.4, 0.14, tone[3], skip=('back', 'top', 'bottom'))
        for i in range(max(2, n)):
            x = u - w / 2 + 0.25 + i * (w - 0.5) / (max(2, n) - 1)
            beam(b, 'wood', s.at(x, y - 0.95, 0.05), s.at(x, y - 0.3, out - 0.1), 0.14, tone[0])


def range_roof(b, outer, court, base, eave, rise, detail, reach=1.15, bells=False, skip=()):
    """The ring of ranges round a court under one roof: out to the walls' foot, in over the court."""
    ridge = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(outer, court)]
    low = moved(outer, reach)
    n = min(math.dist(p, q) for p, q in zip(outer, court)) / 2
    tiled(b, low, ridge, base + eave, base + eave + rise, detail, skip=skip, bells=bells)
    tiled(b, moved(court, -0.95), ridge, base + eave, base + eave + rise, detail, hips=False)
    for p, q in zip(ridge, ridge[1:] + ridge[:1]):
        beam(b, 'tiles', (p[0], base + eave + rise + 0.08, p[1]), (q[0], base + eave + rise + 0.08, q[1]), 0.3, RIDGE)


def order(ring):
    """An outline of four, from the south-west corner by the north-west, north-east and south-east."""
    n = sorted(ring, key=lambda p: p[1] - 0.25 * p[0])
    north, south = sorted(n[:2]), sorted(n[2:])
    return [south[0], north[0], north[1], south[1]]


def court_walls(b, hard, ring, base, height, floors, detail, arcs=()):
    """The walls round a court, looking into it. `ring` as from order(); sides: west, north, east, south."""
    level = 1 if detail == 0 else 2  # seen only from above
    for i in range(4):
        a, c = ring[i], ring[(i + 1) % 4]
        s, w = face_of(a, c, base)
        middle = (sum(p[0] for p in ring) / 4, sum(p[1] for p in ring) / 4)
        if (middle[0] - s.x) * s.v[0] + (middle[1] - s.z) * s.v[1] < 0:
            s = Spot(s.x, s.z, s.yaw + math.pi, base)
        brickwork(b, hard, s, w, -0.4, height, detail, i)
        s.box(b, 'stone', 0, 0.1, 0.35, w, 0.36, 0.7, STONE, skip=('bottom', 'back'))
        for f in range(floors):
            y = f * height / floors
            if f:
                cornice(b, s, w, y, level)
                s.box(b, 'wood', 0, y, 0.07, w, 0.2, 0.14, OAK_DARK, skip=('back',))
            if f == 0:  # an arcade in the middle of the side, small windows by it
                h = 2.0
                panel(b, 'dark', s, -1.9, 1.9, 0.28, 0.28 + h, 0.02, '#1c1512')
                arches(b, s, -1.95, 1.95, 0.28, 0.14, h, 3, level, CARVED, 0.24, 'wood')
                s.box(b, 'wood', 0, 0.28 + h + 0.1, 0.12, 4.5, 0.2, 0.26, OAK_DARK, skip=('back',))
                for u in (-w * 0.38, w * 0.38):
                    sash(b, s, u, 1.05, 0.7, 0.85, level)
            elif f == floors - 1 and floors > 2:  # the leaning gallery under the eave
                b.face('wood', [s.at(-w / 2, y + 0.15, 0.2), s.at(w / 2, y + 0.15, 0.2), s.at(w / 2, height, 0.62), s.at(-w / 2, height, 0.62)], OAK_DARK)
                n = max(3, round(w / 1.15))
                for k in range(n):
                    u = -w / 2 + (k + 0.5) * w / n
                    screen(b, s, u, y + 0.75, 0.72, 1.05, level, out=0.5)
                s.box(b, 'wood', 0, y + 0.5, 0.42, w, 0.42, 0.14, CARVED, skip=('back',))
            else:
                n = max(2, round(w / 2.4))
                for k in range(n):
                    sash(b, s, -w / 2 + (k + 0.5) * w / n, y + 0.95, 0.8, 1.05, level, True)


def pave_court(b, ring, y, detail, colour='#cfc4b4'):
    b.face('slabs', [(x, y, z) for x, z in ring[::-1]], colour, uv=[(x / 2, z / 2) for x, z in ring[::-1]])


def upright(ring):
    """The same outline, counted the way that makes its faces look up."""
    turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))
    return ring[::-1] if turn > 0 else ring


def south_palace(b, hard, data, ground, detail, lists):
    """Sundari Chowk with its sunken bath, and Mul Chowk with Taleju's door, one long low range to the
    street; over them the tower of Taleju Bhawani and the eight-sided Taleju."""
    out, (mul, sundari) = [tuple(p) for p in data['chowks']['south']['outer'][0]], [[tuple(p) for p in r] for r in data['chowks']['south']['courts']]
    if mul[0][1] > sundari[0][1]:
        mul, sundari = sundari, mul
    south_west, south_east, north_west, north_east = (-3943.8, 1917.4), (-3920.9, 1923.1), (-3931.4, 1866.8), (-3900.4, 1874.2)
    a, c = (-3939.15, 1898.6), (-3916.0, 1904.2)  # where the two courts' roofs meet
    east = (-3908.6, 1907.0)
    for name, outer, court, eave, rise, floors in (('sundari', [south_west, a, c, south_east], sundari, 6.7, 2.6, 3), ('mul', [a, north_west, north_east, east], mul, 5.9, 2.5, 2)):
        base = min(ground(*p) for p in outer)
        court = order(court)
        range_roof(b, outer, court, base, eave, rise, detail)
        court_walls(b, hard, court, base, eave, floors, detail)
        pave_court(b, upright(court), base + 0.12 if name == 'mul' else base + 0.12, detail)
        for i, (p, q) in enumerate(zip(outer, outer[1:] + outer[:1])):
            s, w = face_of(p, q, base)
            if inside((s.x + s.v[0], s.z + s.v[1]), outer):
                s = Spot(s.x, s.z, s.yaw + math.pi, base)
            if (name, i) in (('sundari', 1), ('mul', 3)) and i == 1:
                continue
            brickwork(b, hard, s, w, -0.5, eave, detail, i)
            if i == 0:
                street_front(b, hard, s, w, eave, detail, name)
            elif name == 'sundari' and i == 3:
                shop_front(b, hard, s, w, eave, ground, detail)
            else:
                n = max(2, round(w / 3.2))
                for k in range(n):
                    sash(b, s, -w / 2 + (k + 0.5) * w / n, 3.7, 0.75, 1.0, max(1, detail))
                cornice(b, s, w, 3.1, max(1, detail))
        if name == 'sundari':
            tusha_hiti(b, hard, court, base + 0.12, detail)
        else:
            c0 = (sum(p[0] for p in court) / 4, sum(p[1] for p in court) / 4)
            q = Spot(c0[0], c0[1], fit(court, SOUTH)[1], base)  # the small gilt shrine in the middle
            stage(b, hard, q, 2.2, 2.2, 0.0, 0.5, STONE, detail)
            q.box(b, 'gilt', 0, 1.2, 0, 1.0, 1.5, 1.0, GOLD_DARK, skip=('bottom',))
            tiled(b, rect(q, 0.95, 0.95), rect(q, 0.1, 0.1), base + 1.95, base + 2.75, detail, 'gilt', GILT)
            finial(b, q.at(0, 2.7, 0), 0.5)
    # Taleju Bhawani over the wing between the courts.
    c, yaw, w, d = fit([tuple(p) for p in data['shapes']['taleju']], WEST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    walls(b, None, s, 3.0, 3.0, 6.0, 4.5, detail)
    storeys(b, None, s, [(3.0, 3.0, 8.3, 10.6, 5.3, 5.3, 2.1), (2.3, 2.3, 12.4, 14.0, 3.9, 3.9, 1.6), (1.45, 1.45, 15.4, 16.9, 2.5, 2.5, 1.05)], detail, 0.75, top_mat='metal')
    # The north wing stands a storey higher, with one long lattice under its eave.
    p, q = (-3927.6, 1867.6), (-3902.0, 1873.8)
    s, w = face_of(p, q, ground(*p))
    s = Spot(*s.at(0, 0, -2.4)[::2], s.yaw, s.base)
    for t, half, out in wall_faces(s, w / 2, 2.5):
        f = Spot(*t.at(0, 0, out)[::2], t.yaw, t.base)
        brickwork(b, None, f, half * 2, 5.0, 10.2, detail)
        if half > 5 and detail < 2:
            n = 12
            for i in range(n):
                screen(b, f, (i - (n - 1) / 2) * 1.35, 8.3, 1.15, 1.35, max(1, detail))
            f.box(b, 'wood', 0, 9.8, 0.08, n * 1.35 + 0.3, 0.2, 0.2, OAK_DARK, skip=('back',))
            f.box(b, 'wood', 0, 8.18, 0.08, n * 1.35 + 0.3, 0.2, 0.2, OAK_DARK, skip=('back',))
    props(b, wall_faces(s, w / 2, 2.5), 10.2, 1.0, max(1, detail), drop=0.9, gap=1.4)
    tiled(b, rect(s, w / 2 + 1, 3.6), rect(s, w / 2 - 2.0, 0.15), s.base + 10.2, s.base + 12.0, detail)
    beam(b, 'tiles', s.at(-w / 2 + 2, 12.1, 0), s.at(w / 2 - 2, 12.1, 0), 0.3, RIDGE)
    eight_sided(b, hard, data['shapes'], ground, detail)


def street_front(b, hard, s, w, eave, detail, name):
    """The long low front on the street: a plinth course, a string course, few small windows, one carved door
    with its guardians, and struts under the eave."""
    cornice(b, s, w, 3.15, detail)
    s.box(b, 'wood', 0, 3.15, 0.08, w, 0.16, 0.16, OAK_DARK, skip=('back',))
    q = Spot(s.x, s.z, s.yaw, s.base)
    at = -1.5 if name == 'sundari' else 2.0
    d = Spot(*s.at(at, 0, 0)[::2], s.yaw, s.base)
    door(b, d, 0.45, 0.0, 1.3, 2.1, detail, crest=('gilt', '#a5823c') if name == 'sundari' else ('wood', CARVED))
    n = 4 if name == 'sundari' else 8
    for i in range(n):
        u = -w / 2 + (i + 0.5) * w / n
        if abs(u - at) > 1.8:
            sash(b, s, u, 1.35, 0.55, 0.6, detail)
        sash(b, s, u, 4.1, 0.95, 1.1, detail, i % 2 == 0)
    if name == 'sundari':  # three windows over the door, the middle one of gilt and ivory
        bay(b, s, at, 3.95, 3.6, 1.5, 0.35, 3, detail, gilt=True)
    props(b, [(q, w / 2, 0.0)], eave, 1.05, detail, drop=1.15, gap=1.5)
    for side, kind in ((-1, 'a'), (1, 'b')):
        u = at + side * 1.65
        block(b, s, u, -0.2, 0.75, 0.9, 1.0, 1.0, colour=STONE)
        if name == 'mul':
            if detail == 0:
                lion(b, s, u, 0.8, 0.75, 1.0)
        else:  # Hanuman under his cloak of red paste, and Narasimha
            colour = '#b8371f' if side < 0 else STONE_DARK
            mat = 'paint' if side < 0 else 'stone'
            ball(b, mat, s.at(u, 1.25, 0.75), (0.36, 0.48, 0.34), colour, s.yaw, detail)
            ball(b, mat, s.at(u, 1.85, 0.78), (0.2, 0.24, 0.2), colour, s.yaw, detail)
        if hard is not None:
            s.box(hard, 'collision', u, 0.8, 0.75, 0.9, 2.0, 1.0)


def shop_front(b, hard, s, w, eave, ground, detail):
    """The end towards Mangal Bazaar: carved windows above, a lean-to roof, and shops under blue sheets."""
    hood = [s.at(-w / 2 - 0.3, 0, 1.5)[::2], s.at(w / 2 + 0.3, 0, 1.5)[::2], s.at(w / 2 + 0.3, 0, 0.02)[::2], s.at(-w / 2 - 0.3, 0, 0.02)[::2]]
    tiled(b, hood, [hood[3], hood[2], hood[2], hood[3]], s.base + 2.75, s.base + 3.45, detail, hips=False, skip=(1, 2, 3))
    cornice(b, s, w, 3.75, detail)
    n = 6
    for i in range(n):
        u = -w / 2 + (i + 0.5) * w / n
        a = w / n / 2 - 0.2
        shut = i in (1, 4)
        panel(b, 'paint' if shut else 'dark', s, u - a, u + a, 0.1, 2.3, 0.04, '#7a4a30' if shut else '#231b16')
        for x in (-a, a):
            s.box(b, 'wood', u + x, 1.25, 0.1, 0.18, 2.4, 0.2, OAK, skip=('back',))
        s.box(b, 'wood', u, 2.45, 0.1, a * 2 + 0.3, 0.2, 0.22, OAK_DARK, skip=('back',))
        if not shut and detail < 2:
            wares(b, Spot(*s.at(u, 0, 0.35)[::2], s.yaw, s.base), 0.05, a * 1.6, 1, i)
        sash(b, s, u, 4.35, 0.95, 1.1, detail, True)
    if detail < 2:
        for u, colour in ((-w * 0.28, '#1f7f8c'), (w * 0.18, '#2a8ea0')):
            q = [s.at(u - 1.7, 2.2, 1.9), s.at(u + 1.7, 2.2, 1.9), s.at(u + 1.7, 2.75, 1.35), s.at(u - 1.7, 2.75, 1.35)]
            b.face('cloth', q, colour)
    props(b, [(s, w / 2, 0.0)], eave, 1.05, detail, drop=1.0, gap=1.4)


def tusha_hiti(b, hard, court, y, detail):
    """Tusha Hiti (1647), the king's oval bath: a low kerb set with little figures round a dark basin, with a
    stone Krishna Mandir in small at its head, and the two pillars and stone bed beside it. The basin is
    drawn level with the court, not dug."""
    c = (sum(p[0] for p in court) / 4, sum(p[1] for p in court) / 4)
    yaw = fit(court, SOUTH)[1]
    s = Spot(c[0] - 0.4, c[1] + 0.6, yaw, y)
    n = (20, 12, 8)[detail]
    oval = lambda k, h: [s.at(k * 1.25 * math.sin(i * math.tau / n), h, k * 1.75 * math.cos(i * math.tau / n)) for i in range(n)]
    for (r0, y0), (r1, y1) in zip([(1.16, 0), (1.2, 0.3), (1.16, 0.55), (0.92, 0.55), (0.88, 0.02)], [(1.2, 0.3), (1.16, 0.55), (0.92, 0.55), (0.88, 0.02), (0.0, 0.02)]):
        low, high = oval(r0, y0), oval(r1, y1)
        for i in range(n):
            j = (i + 1) % n
            q = [low[i], low[j], high[j], high[i]]
            b.face('stone', q if r1 else q[:3], GREY_DARK if r1 == 0 else STONE_DARK)
    if detail == 0:
        for i in range(n):
            if i != 0:
                p = oval(1.04, 0.6)[i]
                ball(b, 'stone', (p[0], p[1] + 0.12, p[2]), (0.1, 0.2, 0.1), STONE, 0, 1)
    if detail < 2:
        q = Spot(*s.at(0, 0, -2.3)[::2], yaw, y)
        for k, (r, h0, h1) in enumerate(((0.55, 0, 0.5), (0.42, 0.5, 1.0), (0.3, 1.0, 1.35))):
            q.box(b, 'stone', 0, (h0 + h1) / 2, 0, r * 2, h1 - h0, r * 2, STONE_DARK, skip=('bottom',))
            q.box(b, 'stone', 0, h1, 0, r * 2 + 0.16, 0.08, r * 2 + 0.16, STONE_DARK)
        lathe(b, 'stone', q.at(0, 1.35, 0), [(0.26, 0), (0.24, 0.4), (0.12, 0.7), (0.0, 0.95)], 8, STONE_DARK)
        for u, v in ((-2.0, 2.4), (2.0, 2.4)):
            s.box(b, 'stone', u, 1.7, v, 0.26, 3.4, 0.26, STONE_DARK, skip=('bottom',))
            lathe(b, 'stone', s.at(u, 3.4, v), [(0.16, 0), (0.38, 0.14), (0.42, 0.28), (0.0, 0.34)], 8, STONE_DARK)
        s.box(b, 'stone', 2.4, 0.42, -1.4, 1.5, 0.16, 2.3, GREY_DARK)
        for u, v in ((1.85, -2.3), (2.95, -2.3), (1.85, -0.5), (2.95, -0.5)):
            s.box(b, 'stone', u, 0.17, v, 0.2, 0.36, 0.2, GREY_DARK, skip=('bottom',))
    if hard is not None:
        s.box(hard, 'collision', 0, 0.3, 0, 2.6, 0.6, 3.6)


def eight_sided(b, hard, shapes, ground, detail):
    """The Taleju temple on Mul Chowk's north-east corner: a square brick tower turning eight-sided under
    three roofs, the topmost of copper."""
    ring = [tuple(shapes['octagon'][i]) for i in (3, 4, 6, 7)]
    c, yaw, w, d = fit(ring, WEST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    hw, hd = w / 2, d / 2
    for t, half, out in wall_faces(s, hw, hd):
        f = Spot(*t.at(0, 0, out)[::2], t.yaw, t.base)
        brickwork(b, hard, f, half * 2, -0.5, 13.2, detail)
        for y in (3.1, 6.3, 9.5):
            cornice(b, f, half * 2, y, max(1, detail))
        for y in (4.2, 7.4, 10.6):
            for u in (-half * 0.45, half * 0.45):
                sash(b, f, u, y, 0.85, 1.15, max(1, detail))
    turn = yaw + math.pi / 8
    def eaves8(r, inner, y, rise, wall, mat='tiles', tint=None):
        tiled(b, octagon(c, r, turn), octagon(c, inner, turn), s.base + y, s.base + y + rise, detail, mat, tint, tips=0.5, bells=True)
        faces = [Spot(c[0], c[1], turn + math.pi / 2 + math.pi / 8 + k * math.pi / 4, s.base) for k in range(8)]
        props(b, [(q, wall * math.sin(math.pi / 8), wall * math.cos(math.pi / 8)) for q in faces], y, (r - wall) * 0.92, detail, drop=1.2, gap=0.9)
        return faces
    def ring8(r, y0, y1):
        o = octagon(c, r, turn)
        for i in range(8):
            j = (i + 1) % 8
            p, q = o[i], o[j]
            run = math.dist(p, q) / 2
            b.face('brick', [(p[0], s.base + y0, p[1]), (q[0], s.base + y0, q[1]), (q[0], s.base + y1, q[1]), (p[0], s.base + y1, p[1])], WHITE, uv=[(0, y0 / 2), (run, y0 / 2), (run, y1 / 2), (0, y1 / 2)])
    tiled(b, rect(s, hw + 1.3, hd + 1.3), rect(s, hw - 0.5, hd - 0.5), s.base + 11.6, s.base + 12.9, detail)
    y = 12.6
    for r, eave, reach, rise in ((3.3, 15.1, 5.6, 1.95), (2.75, 18.6, 4.4, 1.6), (1.75, 21.9, 2.85, 1.25)):
        ring8(r, y, eave)
        last = r < 2
        faces = eaves8(reach, 0.25 if last else {3.3: 2.75, 2.75: 1.75}[r], eave, rise, r, 'metal' if last else 'tiles', SHEET if last else None)
        if detail < 2:
            for q in faces:
                h = eave - y - 1.5
                if h > 0.4:
                    screen(b, Spot(*q.at(0, 0, r * math.cos(math.pi / 8))[::2], q.yaw, q.base), 0, y + 0.5, r * 0.4, h, max(1, detail))
        y = eave + rise - 0.1
    crown(b, (c[0], s.base + 23.1, c[1]), 0.8, detail)


def degutale(b, hard, data, ground, detail):
    """Degutale: a tower of brick with a timber gallery under a skirt of tiles, a parapet over it, and three
    roofs one above another, the last of copper under a great gilt pinnacle."""
    ring = [tuple(p) for p in data['shapes']['degutale']]
    c, yaw, w, d = fit([ring[6], ring[7], ring[0], ring[2]], WEST)
    s = Spot(c[0], c[1], yaw, min(ground(*p) for p in ring))
    hw, hd = w / 2, d / 2
    for side, (t, half, out) in enumerate(wall_faces(s, hw, hd)):
        f = Spot(*t.at(0, 0, out)[::2], t.yaw, t.base)
        brickwork(b, hard, f, half * 2, -0.5, 10.6, detail, side)
        level = detail if side == 0 else max(1, detail)
        for y in (3.6, 7.0):
            cornice(b, f, half * 2, y, level)
            f.box(b, 'wood', 0, y, 0.08, half * 2, 0.18, 0.16, OAK_DARK, skip=('back',))
        for u in (-0.72, -0.36, 0.36, 0.72):
            sash(b, f, u * half, 1.35, 0.75, 1.0, level)
            sash(b, f, u * half, 4.75, 0.95, 1.35, level, True)
        if side == 0:
            door(b, f, 0.45, 0.0, 1.4, 2.2, detail, crest=('wood', CARVED))
            bay(b, f, 0, 4.7, 3.4, 1.6, 0.4, 3, detail)
        # The gallery, standing out on brackets.
        f.box(b, 'wood', 0, 9.2, 0.35, half * 2 + 0.7, 2.6, 0.7, OAK_DARK, skip=('back',))
        f.box(b, 'wood', 0, 8.35, 0.74, half * 2 + 0.8, 0.8, 0.1, CARVED, skip=('back',))
        n = 14
        for i in range(n):
            u = -half + (i + 0.5) * 2 * half / n
            arched(b, f, u, 8.95, 0.72, 0.78, 1.25, max(1, detail))
        if detail < 2:
            for i in range(n + 1):
                u = -half + i * 2 * half / n
                f.box(b, 'wood', u, 9.5, 0.76, 0.13, 1.6, 0.14, '#b0774f', skip=('back', 'top', 'bottom'))
                if i % 2 == 0:
                    beam(b, 'wood', f.at(u, 7.2, 0.05), f.at(u, 7.95, 0.62), 0.16, OAK)
    tiled(b, rect(s, hw + 1.55, hd + 1.55), rect(s, hw - 0.2, hd - 0.2), s.base + 10.7, s.base + 11.8, detail, tips=0.4)
    s.box(b, 'brick', 0, 12.4, 0, (hw - 0.2) * 2, 1.4, (hd - 0.2) * 2, '#f3e8e2', skip=('bottom', 'top'))
    s.box(b, 'stone', 0, 13.12, 0, (hw - 0.1) * 2, 0.16, (hd - 0.1) * 2, SAND)
    hw, hd = hw - 1.5, hd - 1.5
    for t, half, out in wall_faces(s, hw, hd):
        f = Spot(*t.at(0, 0, out)[::2], t.yaw, t.base)
        brickwork(b, None, f, half * 2, 13.0, 17.4, detail, solid=False)
        f.box(b, 'wood', 0, 15.95, 0.1, half * 2 + 0.3, 0.3, 0.24, CARVED, skip=('back',))
        for u in (-0.62, 0, 0.62):
            sash(b, f, u * half, 13.95, 0.95 if u else 1.1, 1.3, detail, u != 0)
    storeys(b, None, s, [(hw, hd, None, 17.4, 10.3, 10.3, 3.6), (4.9, 4.9, 20.8, 22.6, 7.2, 7.2, 2.6), (3.0, 3.0, 25.0, 26.7, 4.6, 4.6, 1.9)], detail, 1.45, top_mat='metal')


def museum(b, hard, data, ground, detail):
    """Mani Keshar Chowk (1734), the Patan Museum: the Golden Gate under its gilt torana with stone lions, the
    Golden Window over it, carved bays at the ends, and an open turret on each corner of the front."""
    outer = [tuple(p) for p in data['chowks']['museum']['outer'][0]]
    front_north, front_south, north_east, south_east = (-3919.2, 1812.9), (-3925.3, 1842.6), (-3891.6, 1820.1), (-3899.2, 1850.3)
    south_east = (-3898.0, 1849.4)
    corners = [front_south, front_north, north_east, south_east]
    court = order([tuple(p) for p in data['chowks']['museum']['courts'][0]])
    base = min(ground(*p) for p in corners[:2])
    eave = 8.5
    range_roof(b, corners, court, base, eave, 1.9, detail, 1.35)
    court_walls(b, hard, court, base, eave, 3, detail)
    pave_court(b, upright(court), base + 0.12, detail)
    q = Spot(sum(p[0] for p in court) / 4, sum(p[1] for p in court) / 4, WEST, base)  # Keshav Narayan's small temple
    stage(b, hard, q, 2.6, 2.6, 0.0, 0.7, STONE, detail)
    q.box(b, 'brick', 0, 1.7, 0, 1.5, 2.0, 1.5, WHITE, skip=('bottom',))
    door(b, q, 0.75, 0.75, 0.6, 1.2, max(1, detail), crest=('gilt', GILT))
    tiled(b, rect(q, 1.4, 1.4), rect(q, 0.12, 0.12), base + 2.7, base + 3.8, detail, 'gilt', '#c79a45', tips=0.3)
    finial(b, q.at(0, 3.75, 0), 0.5)
    for i, (p, c) in enumerate(zip(corners, corners[1:] + corners[:1])):
        s, w = face_of(p, c, base)
        if inside((s.x + s.v[0], s.z + s.v[1]), corners):
            s = Spot(s.x, s.z, s.yaw + math.pi, base)
        brickwork(b, hard, s, w, -0.7 if i != 1 else -1.0, eave, detail, i)
        for y in (3.4, 6.2):
            cornice(b, s, w, y, detail if i == 0 else max(1, detail))
            s.box(b, 'wood', 0, y, 0.07, w, 0.14, 0.14, OAK_DARK, skip=('back',))
        props(b, [(s, w / 2, 0.0)], eave, 1.2, detail if i < 2 else max(1, detail), drop=1.0, gap=1.7)
        if i:
            n = round(w / 3.2)
            for k in range(n):
                u = -w / 2 + (k + 0.5) * w / n
                sash(b, s, u, 1.2, 0.7, 0.9, max(1, detail))
                sash(b, s, u, 4.2, 0.9, 1.1, max(1, detail))
                sash(b, s, u, 6.8, 0.8, 0.95, max(1, detail))
            continue
        # The front, window by window from a photo taken straight at it.
        for u in (-11.3, 11.6):
            t = Spot(*s.at(u, 0, 0)[::2], s.yaw, base)
            door(b, t, 0.5, 0.0, 0.95, 1.95, detail, crest=('wood', AGED[2]))
            sash(b, s, u, 3.95, 1.25, 1.35, detail, tone=AGED)
            bay(b, s, u, 6.55, 4.3, 1.5, 0.55, 3, detail, tone=AGED)
        for u in (-13.5, -8.8, 9.0, 14.0):
            sash(b, s, u, 4.2, 0.95, 0.85, detail, tone=AGED)
        for u in (-6.35, -3.7, 3.7, 6.5):
            broad(b, s, u, 4.15, 0.95, 1.1, detail, AGED)
        for u in (-6.4, -4.4, 4.4, 6.6):
            sash(b, s, u, 6.75, 1.05 if abs(u) > 5 else 0.7, 1.05 if abs(u) > 5 else 0.7, detail, abs(u) > 5, tone=AGED)
        bay(b, s, 0, 6.5, 6.1, 1.65, 0.75, 3, detail, gilt=True, tone=AGED)
        if detail == 0:  # the row of little gods along its rail, and the scalloped crests of the side screens
            for k in range(22):
                u = (k - 10.5) * 0.275
                if abs(u) > 1.1:
                    s.box(b, 'wood', u, 6.74, 0.86, 0.17, 0.4, 0.09, AGED[3] if k % 2 else AGED[0], skip=('back', 'bottom'))
            for u in (-2.03, 2.03):
                b.face('wood', [s.at(u + 0.8 * math.cos(i * math.pi / 8), 7.85 + 0.34 * math.sin(i * math.pi / 8), 0.86) for i in range(9)], AGED[2])
        golden_gate(b, hard, s, detail)
        # The attic: one long lattice under a second roof, and the turrets.
        a = Spot(*s.at(0, 0, -3.7)[::2], s.yaw, base)
        for t, half, out in wall_faces(a, 10.6, 2.0):
            f = Spot(*t.at(0, 0, out)[::2], t.yaw, base)
            panel(b, 'wood', f, -half, half, 9.0, 11.0, 0, OAK_DARK)
            if half > 5 and detail < 2:
                for k in range(18):
                    screen(b, f, (k - 8.5) * 1.17, 9.95, 0.98, 0.95, max(1, detail))
        tiled(b, rect(a, 11.6, 3.1), rect(a, 11.2, 0.15), base + 11.0, base + 12.1, detail, hips=False)
        beam(b, 'tiles', a.at(-11.3, 12.2, 0), a.at(11.3, 12.2, 0), 0.3, RIDGE)
        ball(b, 'gilt', a.at(0, 12.7, 0), (0.16, 0.45, 0.14), GILT, a.yaw, detail)
        for u in (-12.9, 12.9):
            t = Spot(*s.at(u, 0, -3.6)[::2], s.yaw, base)
            t.box(b, 'brick', 0, 10.1, 0, 4.0, 2.4, 4.0, WHITE, skip=('bottom', 'top'))
            t.box(b, 'wood', 0, 11.36, 0, 4.3, 0.16, 4.3, OAK_DARK)
            for f, half, out in wall_faces(t, 1.9, 1.9):
                arches(b, f, -half, half, 11.4, out, 1.55, 3, max(1, detail), OAK, 0.2, 'wood', first=1)
                f.box(b, 'wood', 0, 11.95, out, half * 2, 0.08, 0.1, OAK_DARK)
                if detail < 2:
                    b.face('lattice', [f.at(-half, 11.45, out + 0.02), f.at(half, 11.45, out + 0.02), f.at(half, 11.92, out + 0.02), f.at(-half, 11.92, out + 0.02)], '#b08a6c', uv=[(0, 0), (6, 0), (6, 1), (0, 1)])
            tiled(b, rect(t, 3.0, 3.0), rect(t, 0.35, 0.35), base + 13.0, base + 14.1, detail)
            if u > 0:
                lathe(b, 'metal', t.at(0, 12.0, 0), [(0.36, 0), (0.28, 0.2), (0.24, 0.55), (0.08, 0.7), (0.03, 1.0)], 8, '#6d5c3a')


def golden_gate(b, hard, s, detail, tone=AGED):
    """The gate itself: a doorway and torana of gilt copper."""
    w, h, y = 1.3, 2.25, 0.75
    s.box(b, 'gilt', 0, y + h / 2, 0.05, w, h, 0.08, GOLD_DARK, skip=('back',))
    if detail == 0:  # its studded leaves
        for i in range(6):
            for j in range(9):
                if i in (0, 5) or j % 2 == 0:
                    s.box(b, 'gilt', -w / 2 + (i + 0.5) * w / 6, y + (j + 0.5) * h / 9, 0.11, 0.09, 0.09, 0.05, GILT, skip=('back',))
    for k, (g, v) in enumerate(((0.0, 0.3), (0.17, 0.22), (0.36, 0.14))):
        for u in (-1, 1):
            s.box(b, 'gilt' if k < 2 else 'wood', u * (w / 2 + g + 0.09), y + (h + g) / 2, v / 2 + 0.02, 0.18, h + g, v, GILT if k == 0 else GOLD_DARK if k == 1 else tone[2], skip=('back',))
        s.box(b, 'gilt' if k < 2 else 'wood', 0, y + h + g + 0.09, v / 2 + 0.02, w + g * 2 + 0.36, 0.18, v, GILT if k == 0 else GOLD_DARK if k == 1 else tone[2], skip=('back',))
    r, cy = 1.25, y + h + 0.42
    n = 16 if detail == 0 else 8
    for k, (size, colour) in enumerate(((1.0, GOLD_DARK), (0.88, GILT), (0.6, '#8d6a24'))):
        b.face('gilt', [s.at(r * size * math.cos(i * math.pi / n), cy + r * size * (0.98 * math.sin(i * math.pi / n) + 0.24 * max(0, math.sin(i * math.pi / n)) ** 9), 0.24 + k * 0.05) for i in range(n + 1)], colour)
    if detail < 2:
        for u, up, a in ((0, 0.42, 0.17), (-0.42, 0.28, 0.11), (0.42, 0.28, 0.11), (0, 0.98, 0.16), (-0.75, 0.2, 0.09), (0.75, 0.2, 0.09)):
            ball(b, 'gilt', s.at(u, cy + up, 0.38), (a, a * 1.7, a * 0.6), GILT, s.yaw, detail)
        finial(b, s.at(0, cy + r * 1.18, 0.26), 0.42)
        for i in range(1, 9):
            t = i * math.pi / 9
            ball(b, 'gilt', s.at(r * 0.94 * math.cos(t), cy + r * 0.94 * math.sin(t), 0.32), (0.09, 0.12, 0.06), GILT, s.yaw, max(1, detail))
        # Dark carved timber behind: posts to the ears of the torana, and long lintels above and below it.
        panel(b, 'wood', s, -1.4, 1.4, 3.5, 5.1, 0.03, tone[1])
        for k in range(9 if detail == 0 else 0):  # open carving behind the torana
            s.box(b, 'wood', (k - 4) * 0.31, 4.3, 0.06, 0.07, 1.6, 0.06, tone[2], skip=('back', 'top', 'bottom'))
        for u in (-1, 1):
            s.box(b, 'wood', u * 1.42, 3.0, 0.1, 0.2, 4.5, 0.2, tone[3], skip=('back',))
            s.box(b, 'wood', u * 1.62, 3.0, 0.06, 0.18, 4.5, 0.12, tone[1], skip=('back',))
            # Ears where the frame meets the string course: stepped boards round a strip of gilt.
            s.box(b, 'wood', u * 2.15, 3.62, 0.08, 1.1, 0.24, 0.16, tone[2], skip=('back',))
            s.box(b, 'wood', u * 2.35, 3.14, 0.07, 1.4, 0.4, 0.14, tone[0], skip=('back',))
            s.box(b, 'gilt', u * 2.3, 3.14, 0.13, 1.1, 0.2, 0.06, GOLD_DARK, skip=('back',))
            s.box(b, 'wood', u * 2.0, 4.86, 0.07, 0.7, 0.24, 0.14, tone[0], skip=('back',))
            s.box(b, 'gilt', u * 2.55, 2.5, 0.03, 0.36, 0.36, 0.06, GOLD_DARK, skip=('back',))
        for y0, wide, tall, out, colour in ((5.08, 4.3, 0.2, 0.16, tone[3]), (5.26, 4.7, 0.16, 0.24, tone[2]), (5.4, 4.9, 0.1, 0.3, tone[1])):
            s.box(b, 'wood', 0, y0, out / 2, wide, tall, out, colour, skip=('back',))
        if detail == 0:  # carved band along it
            for i in range(17):
                s.box(b, 'wood', (i - 8) * 0.27, 5.26, 0.26, 0.15, 0.1, 0.05, tone[3], skip=('back',))
        for u in (-1, 1):  # turned gilt columns, and the river goddesses at the torana's feet
            lathe(b, 'gilt', s.at(u * (w / 2 + 0.3), y, 0.34), [(0.12, 0), (0.12, 0.2), (0.07, 0.3), (0.08, h * 0.5), (0.12, h * 0.55), (0.07, h * 0.62), (0.07, h - 0.3), (0.13, h - 0.12), (0.13, h + 0.1)], (8, 5)[detail], GILT)
            ball(b, 'gilt', s.at(u * 1.12, cy + 0.12, 0.36), (0.13, 0.22, 0.09), GILT, s.yaw, max(1, detail))
        if detail == 0:
            for i in range(15):  # the beaded rim
                a = (i + 0.5) * math.pi / 15
                ball(b, 'gilt', s.at(r * 1.02 * math.cos(a), cy + r * 1.02 * math.sin(a), 0.28), (0.07, 0.07, 0.06), GOLD_DARK, s.yaw, 2)
            for i in range(7):
                s.box(b, 'gilt', (i - 3) * 0.3, y + h + 0.36, 0.33, 0.2, 0.16, 0.08, GOLD_DARK, skip=('back',))
    s.box(b, 'oldbrick', 0, 0.3, 1.1, 5.4, 0.66, 2.2, '#dccabc', skip=('bottom', 'back', 'top'))
    s.box(b, 'stone', 0, 0.69, 1.1, 5.5, 0.12, 2.3, STONE, skip=('bottom', 'back'))
    s.box(b, 'stone', 0, 0.2, 2.45, 2.4, 0.5, 0.6, STONE_DARK, skip=('bottom', 'back'))
    if hard is not None:
        s.box(hard, 'collision', 0, 0.35, 1.1, 5.4, 0.8, 2.2)
    for u in (-1.75, 1.75):
        s.box(b, 'stone', u, 0.9, 1.0, 1.0, 0.35, 1.3, STONE_DARK, skip=('bottom',))
        if detail == 0:
            lion(b, s, u, 1.05, 1.0, 1.35)
        if hard is not None:
            s.box(hard, 'collision', u, 1.5, 1.0, 1.0, 2.0, 1.3)


def ledge(b, hard, ground, detail, roads):
    """The low plinth along the whole palace front, with a stone seat against the wall."""
    line = [(-3943.6, 1916.2), (-3931.4, 1866.8), (-3925.4, 1842.6), (-3919.3, 1813.0)]
    for a, c in zip(line, line[1:]):
        n = max(1, round(math.dist(a, c) / 5))
        yaw = math.atan2(-(c[1] - a[1]), c[0] - a[0]) + math.pi
        for k in range(n):
            p, q = ((a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t) for t in (k / n, (k + 1) / n))
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            s, w = Spot(m[0], m[1], yaw, max(ground(*p), ground(*q))), math.dist(p, q) + 0.02
            if clearance(s.at(0, 0, 2.6)[::2], roads) < 1.6:
                continue
            s.box(b, 'oldbrick', 0, 0.02, 1.2, w, 0.44, 2.4, '#e0d2c6', skip=('bottom', 'back', 'left', 'right', 'top'))
            s.box(b, 'paving', 0, 0.2, 1.2, w, 0.12, 2.4, '#e9cdb8', skip=('bottom', 'back', 'left', 'right'))
            s.box(b, 'stone', 0, 0.2, 2.45, w, 0.14, 0.34, STONE, skip=('bottom', 'left', 'right'))
            s.box(b, 'oldbrick', 0, 0.44, 0.35, w, 0.4, 0.7, '#dccabc', skip=('bottom', 'back', 'left', 'right', 'top'))
            s.box(b, 'stone', 0, 0.68, 0.36, w, 0.12, 0.76, STONE, skip=('bottom', 'back', 'left', 'right'))
            if hard is not None:
                s.box(hard, 'collision', 0, 0.05, 1.3, w, 0.44, 2.6)
                s.box(hard, 'collision', 0, 0.5, 0.36, w, 0.48, 0.74)


# ---- the taps, the fountain and the pavilions -----------------------------------------------------------

def manga_hiti(b, hard, shapes, ground, detail):
    """Manga Hiti, the sunken tap: brick walls stepping down to a stone floor, three spouts of crocodile
    heads, and the stairs from the square between the two Mani Mandaps."""
    c, yaw, w, d = fit(PIT, WEST)
    rim = 5.15
    low = rim - PIT_FLOOR
    s = Spot(c[0], c[1], yaw, low)
    hw, hd = w / 2, d / 2
    if hard is not None:
        s.box(hard, 'collision', 0, -0.16, 0, hw * 2, 0.4, hd * 2)
    b.face('slabs', [s.at(-hw, 0.04, hd), s.at(hw, 0.04, hd), s.at(hw, 0.04, -hd), s.at(-hw, 0.04, -hd)], '#9aa088', uv=[(0, 0), (w / 2, 0), (w / 2, d / 2), (0, d / 2)])
    for side, t, half, out in sides(s, hw, hd):
        f = Spot(*t.at(0, 0, out)[::2], t.yaw + math.pi, low)
        # Three rises of brick, the lower ones standing further in; the stairs come down the west side.
        for k, (into, y0, y1) in enumerate(((0.0, -0.2, 2.6), (1.5, -0.2, 2.1), (2.8, -0.2, 0.85))):
            for a, e in ([(-half, half)] if side else [(-half, -1.5), (1.5, half)]):
                if k == 2 and side == 0:
                    continue
                m = (a + e) / 2
                f.box(b, 'oldbrick', m, (y0 + y1) / 2, into + 0.02, e - a, y1 - y0, 0.04 if k == 0 else 1.5 * (k > 0), '#cfc3b2', skip=('back', 'bottom', 'top'))
                if k:
                    f.box(b, 'paving', m, y1, into - 0.65, e - a, 0.1, 1.5, '#d8c0ae', skip=('bottom',))
                    if hard is not None:
                        f.box(hard, 'collision', m, (y0 + y1) / 2, into - 0.65, e - a, y1 - y0, 1.4)
                elif hard is not None:
                    f.box(hard, 'collision', m, 1.2, -0.1, e - a, 2.8, 0.2)
        # The wall round the rim, with its stone coping.
        for a, e in ([(-half - 0.3, half + 0.3)] if side else [(-half - 0.3, -1.5), (1.5, half + 0.3)]):
            f.box(b, 'oldbrick', (a + e) / 2, rim - low + 0.3, -0.2, e - a, 1.0, 0.4, '#e4d8ca', skip=('bottom',))
            f.box(b, 'stone', (a + e) / 2, rim - low + 0.84, -0.2, e - a, 0.12, 0.5, STONE)
            if hard is not None:
                f.box(hard, 'collision', (a + e) / 2, rim - low + 0.4, -0.2, e - a, 1.0, 0.4)
    # The stairs, from the brick floor of the square.
    top = s.at(0, 0, hd + 0.4)
    rise = ground(top[0], top[2]) + 0.05 - low
    n = (11, 6, 3)[detail]
    foot = hd + 0.3 - rise / 0.72
    for i in range(n):
        s.box(b, 'stone', 0, rise * (n - i) / n / 2, hd + 0.3 - (i + 0.5) * (rise / 0.72) / n, 3.0, rise * (n - i) / n, (rise / 0.72) / n + 0.02, STONE if i % 2 else STONE_DARK, skip=('bottom',))
    if hard is not None:
        hard.face('collision', [s.at(-1.5, 0, foot), s.at(1.5, 0, foot), s.at(1.5, rise, hd + 0.3), s.at(-1.5, rise, hd + 0.3)][::-1])
        hard.face('collision', [s.at(-1.5, 0, foot), s.at(1.5, 0, foot), s.at(1.5, rise, hd + 0.3), s.at(-1.5, rise, hd + 0.3)])
    # The three spouts, on the south side as one comes down.
    q = s.turned(3)
    for u in (-2.4, 0, 2.4):
        v = -(hw - 2.6)
        q.box(b, 'stone', u, 0.9, v + 0.1, 0.7, 1.2, 0.4, GREY_DARK)
        limb(b, 'stone', q.at(u, 1.15, v + 0.2), q.at(u, 1.05, v + 1.1), 0.18, 0.13, GREY_DARK, 6)
        ball(b, 'stone', q.at(u, 1.16, v + 1.1), (0.16, 0.18, 0.24), GREY_DARK, q.yaw, detail)
        q.box(b, 'stone', u, 0.12, v + 1.3, 1.1, 0.24, 1.1, GREY_DARK, skip=('bottom',))
        if detail < 2:
            q.box(b, 'clear', u, 0.6, v + 1.34, 0.07, 0.95, 0.07, '#dfeef0')
    if detail < 2:
        little_shrine(b, hard, s.at(hw - 4.6, 0, -hd + 4.4), s.yaw, detail, 0.7, 'stone', GREY)


def mandap(b, hard, ring, ground, detail):
    """One of the two Mani Mandaps, open pavilions of carved pillars beside the tap."""
    c, yaw, w, d = fit([tuple(p) for p in ring], WEST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    hw, hd = w / 2 - 1.3, d / 2 - 1.3
    terrace(b, hard, s, hw * 2 + 1.0, hd * 2 + 1.0, -0.6, 0.45, detail, lip=STONE)
    for side, q, half, out in sides(s, hw, hd):
        arches(b, q, -half, half, 0.45, out, 2.4, 3, detail, CARVED, 0.28, 'wood', hard, first=1)
        q.box(b, 'wood', 0, 2.98, out, half * 2 + 0.5, 0.28, 0.4, OAK_DARK)
        q.box(b, 'wood', 0, 3.2, out + 0.05, half * 2 + 0.5, 0.18, 0.42, CARVED)
        if detail < 2 and side:  # a low rail to lean on
            q.box(b, 'wood', 0, 0.95, out, half * 2, 0.1, 0.12, OAK)
    props(b, wall_faces(s, hw, hd), 3.75, 1.2, detail, drop=0.7)
    b.face('wood', [s.at(-hw, 3.2, -hd), s.at(hw, 3.2, -hd), s.at(hw, 3.2, hd), s.at(-hw, 3.2, hd)], OAK_DARK)
    tiled(b, rect(s, w / 2 + 0.2, d / 2 + 0.2), rect(s, 0.25, 0.25), s.base + 3.75, s.base + 6.0, detail, tips=0.45, bells=True)
    crown(b, s.at(0, 6.0, 0), 0.5, detail, spikes=False)


def fountain(b, hard, shapes, ground, detail):
    """The railed round basin by the road: a ring of pale arches below the paving, and a statue on the
    pier in the middle of its bridge."""
    x, z = FOUNTAIN
    level = 6.6  # the paving round it, about
    low = level - FOUNTAIN_FLOOR
    n = (24, 16, 10)[detail]
    r = 4.7
    ring = lambda q, y: [(x + q * math.cos(k * math.tau / n), y, z - q * math.sin(k * math.tau / n)) for k in range(n)]
    def band(mat, r0, y0, r1, y1, colour, inward=False):
        a, c = ring(r0, y0), ring(r1, y1)
        for k in range(n):
            j = (k + 1) % n
            f = [a[k], a[j], c[j], c[k]]
            b.face(mat, f[::-1] if inward else f, colour)
    pale = '#d9d0bf'
    band('render', r, low - 0.1, r, level + 0.35, pale, True)
    band('oldbrick', r + 0.45, level - 0.8, r + 0.45, level + 0.5, '#d6c6b8')
    band('stone', r + 0.55, level + 0.5, r - 0.1, level + 0.5, STONE)
    band('stone', r + 0.55, level + 0.38, r + 0.55, level + 0.5, STONE)
    band('stone', r - 0.1, level + 0.3, r - 0.1, level + 0.5, STONE, True)
    b.face('slabs', ring(r, low + 0.04), '#b9b2a2', uv=[(p[0] / 2, p[2] / 2) for p in ring(r, 0)])
    if hard is not None:
        a, c = ring(r + 0.4, level - 1.5), ring(r + 0.4, level + 1.1)
        for k in range(n):
            j = (k + 1) % n
            hard.face('collision', [a[k], a[j], c[j], c[k]])
    yaw = fit([tuple(p) for p in shapes['harishankar']], EAST)[1]
    s = Spot(x, z, yaw, low)
    for k in range(n if detail < 2 else 0):  # the arches in the wall, and the railing over it
        a = (k + 0.5) * math.tau / n
        q = Spot(x, z, a + math.pi / 2 + math.pi, low)
        if detail == 0:
            pts = [(0.42 * math.cos(t * math.pi / 6), 0.62 + 0.42 * math.sin(t * math.pi / 6)) for t in range(7)]
            b.face('dark', [q.at(u, y, -r * math.cos(math.pi / n) + 0.03) for u, y in [(-0.42, 0.1), (0.42, 0.1)] + pts], '#3a332b')
        e = ring(r + 0.2, level + 0.5)[k]
        limb(b, 'metal', e, (e[0], e[1] + 0.62, e[2]), 0.035, 0.03, '#2f3b34', 4)
        f = ring(r + 0.2, level + 0.5)[(k + 1) % n]
        for y in (0.3, 0.6):
            beam(b, 'metal', (e[0], e[1] + y, e[2]), (f[0], f[1] + y, f[2]), 0.04, '#2f3b34', sides=(0, 1, 3))
    # The bridge from west to east, and the figure on its pedestal.
    top = level + 0.45 - low
    s.box(b, 'render', 0, top - 0.2, 0, 1.3, 0.35, r * 2, pale)
    for u in (-2.4, 2.4):
        s.box(b, 'render', 0, (top - 0.3) / 2, u, 1.1, top - 0.3, 0.7, pale, skip=('bottom',))
    s.box(b, 'render', 0, top / 2, 0, 2.0, top, 2.0, pale, skip=('bottom',))
    s.box(b, 'stone', 0, top + 0.65, 0, 1.0, 1.3, 1.0, '#c98f6c', skip=('bottom',))
    s.box(b, 'stone', 0, top + 1.3, 0, 1.2, 0.14, 1.2, STONE)
    bronze = '#3f3a30'
    ball(b, 'metal', s.at(0, top + 1.72, 0), (0.24, 0.4, 0.2), bronze, yaw, detail)
    ball(b, 'metal', s.at(0, top + 2.24, 0), (0.29, 0.34, 0.2), bronze, yaw, detail)
    ball(b, 'metal', s.at(0, top + 2.74, 0.02), (0.13, 0.17, 0.14), bronze, yaw, detail)


# ---- houses and small things ------------------------------------------------------------------------------

def townhouse(b, hard, ring, ground, floors, colour, detail, mat='render', roof='flat', shops=True, skirts=(1,), seed=0, storey=2.75):
    """A house on the edge of the square: whitewash or brick, dark wooden windows, skirts of tiles between
    the floors, shops below."""
    ring = [tuple(p) for p in ring]
    base = min(ground(*p) for p in ring)
    height = floors * storey + 0.3
    for i, (s, w) in enumerate(edges_of(ring, ground)):
        s = Spot(s.x, s.z, s.yaw, base)
        m = max(1, round(w / 5)) if detail == 0 else 1
        for k in range(m):
            panel(b, mat, s, -w / 2 + k * w / m, -w / 2 + (k + 1) * w / m, -0.5, height, 0, colour)
        if hard is not None:
            hard.face('collision', [s.at(-w / 2, -0.5, 0), s.at(w / 2, -0.5, 0), s.at(w / 2, 6, 0), s.at(-w / 2, 6, 0)])
        n = max(1, round(w / 2.3))
        for f in range(floors):
            y = 0.3 + f * storey
            for k in range(n):
                u, a = -w / 2 + (k + 0.5) * w / n, w / n / 2 - 0.18
                if f == 0 and shops:
                    pick = chance(k, i, seed)
                    panel(b, 'paint' if pick < 0.5 else 'dark', s, u - a, u + a, 0.05, 2.25, 0.03, ('#5b6f86', '#6d3d2a', '#8a8f92', '#3f6350')[int(pick * 8) % 4] if pick < 0.5 else '#2c241e')
                    if detail < 2:
                        panel(b, 'paint', s, u - a, u + a, 2.32, 2.82, 0.12, ('#d9a916', '#b5352a', '#24568f', '#e4ded0', '#2c7a58')[int(chance(i, k, seed + 1) * 5)])
                        if detail == 0 and pick > 0.72:
                            wares(b, Spot(*s.at(u, 0, 0.3)[::2], s.yaw, base), 0.05, min(1.7, a * 1.7), 1, k + i)
                    continue
                if detail == 2:
                    panel(b, 'dark', s, u - 0.42, u + 0.42, y + 0.8, y + 2.0, 0.02, '#3a2a20')
                    continue
                panel(b, 'wood', s, u - 0.53, u + 0.53, y + 0.74, y + 2.12, 0.03, OAK_DARK)
                for x in (-0.215, 0.215):
                    panel(b, 'glass', s, u + x - 0.18, u + x + 0.18, y + 0.84, y + 2.02, 0.04, '#26303a')
                s.box(b, 'wood', u, y + 2.14, 0.07, 1.2, 0.12, 0.14, OAK_DARK, skip=('back', 'left', 'right'))
                if detail == 0:
                    s.box(b, 'wood', u, y + 0.72, 0.07, 1.2, 0.1, 0.14, OAK_DARK, skip=('back', 'left', 'right'))
    for f in skirts:
        y = base + 0.3 + f * storey
        tiled(b, moved(ring, 0.95), moved(ring, 0.0), y - 0.05, y + 0.42, max(1, detail), hips=False)
    if roof == 'flat':
        for s, w in edges_of(ring, ground):
            s = Spot(s.x, s.z, s.yaw, base)
            s.box(b, mat, 0, height + 0.4, -0.08, w, 0.9, 0.16, colour, skip=('bottom',))
        from temples import cap
        cap(b, 'concrete', ring, base + height, '#b7b0a4')
        if detail < 2:
            c = (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))
            lathe(b, 'paint', (c[0], base + height, c[1]), [(0.55, 0), (0.55, 1.1), (0.3, 1.3), (0, 1.32)], 10, '#1d1f22')
    else:
        c, yaw, w, d = fit(ring, roof)
        s = Spot(c[0], c[1], yaw, base)
        if d > w:
            s, w, d = s.turned(1), d, w
        tiled(b, rect(s, w / 2 + 0.9, d / 2 + 0.9), rect(s, max(0.2, w / 2 - d * 0.35), 0.12), base + height, base + height + min(3.0, d * 0.3), detail)
        props(b, wall_faces(s, w / 2, d / 2), height, 0.8, max(1, detail), drop=0.8, gap=1.5)


def furniture(b, hard, ground, yaw, detail):
    """What the user's picture shows at the south end: the arched shrine at the head of the drain, posts and
    chains across the street, the ticket hut and the notice board; benches by the road."""
    x, z = -3949.7, 1896.0
    s = Spot(x, z, yaw - math.pi / 2, ground(x, z))
    s.box(b, 'stone', 0, 0.2, 0, 1.5, 0.7, 0.9, STONE_DARK, skip=('bottom',))
    n = 10
    for r, v, mat, colour in ((0.72, 0.3, 'oldbrick', '#e8d2c2'), (0.52, 0.33, 'stone', GREY)):
        pts = [(-r, 0.5), (r, 0.5)] + [(r * math.cos(k * math.pi / n), 1.25 + r * math.sin(k * math.pi / n)) for k in range(n + 1)]
        b.face(mat, [s.at(u, y, v) for u, y in pts], colour)
        if mat == 'oldbrick':
            b.face(mat, [s.at(u, y, -v) for u, y in pts][::-1], colour)
            for (u0, y0), (u1, y1) in zip(pts[1:], pts[2:] + pts[:1]):
                b.face(mat, [s.at(u0, y0, v), s.at(u0, y0, -v), s.at(u1, y1, -v), s.at(u1, y1, v)], colour)
    ball(b, 'paint', s.at(0, 1.05, 0.36), (0.24, 0.42, 0.12), '#a8432c', s.yaw, detail)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.9, 0, 1.5, 2.2, 0.9)
    # Stone posts with an iron chain; the last span stays open for walkers and riders.
    a, c = (-3948.4, 1896.7), (-3942.4, 1898.3)
    last = None
    for k in range(4):
        px, pz = a[0] + (c[0] - a[0]) * k / 3, a[1] + (c[1] - a[1]) * k / 3
        if k == 3:
            continue
        y = ground(px, pz)
        lathe(b, 'stone', (px, y - 0.1, pz), [(0.2, 0), (0.2, 0.25), (0.13, 0.32), (0.12, 0.78), (0.18, 0.84), (0.16, 0.98), (0, 1.05)], (8, 6, 4)[detail], STONE_DARK)
        if hard is not None:
            hard.box('collision', (px, y + 0.45, pz), (0.35, 1.0, 0.35))
        if last and detail < 2 and k < 2:
            for i in range(6):
                t0, t1 = i / 6, (i + 1) / 6
                p, q = ((last[0] + (px - last[0]) * t, last[1] + (y - last[1]) * t + 0.72 - 1.1 * t * (1 - t), last[2] + (pz - last[2]) * t) for t in (t0, t1))
                beam(b, 'paint', p, q, 0.05, '#3a3630')
        last = (px, y, pz)
    x, z = -3952.8, 1896.3  # the ticket hut
    s = Spot(x, z, yaw - math.pi / 2, ground(x, z))
    s.box(b, 'wood', 0, 1.1, 0, 1.8, 2.5, 1.6, '#a8553c', skip=('bottom',))
    panel(b, 'dark', s, -0.5, 0.5, 1.1, 1.95, 0.82, SHADOW)
    s.box(b, 'wood', 0, 1.02, 0.9, 1.3, 0.08, 0.3, OAK)
    tiled(b, rect(s, 1.45, 1.35), rect(s, 0.12, 0.12), s.base + 2.35, s.base + 3.35, detail)
    if hard is not None:
        s.box(hard, 'collision', 0, 1.1, 0, 1.8, 2.4, 1.6)
    s = Spot(-3950.6, 1892.6, yaw - math.pi / 2, ground(-3950.6, 1892.6))  # the notice
    if detail < 2:
        s.box(b, 'paint', 0, 1.35, 0, 1.0, 1.5, 0.06, '#e9edf0')
        for u in (-0.5, 0.5):
            s.box(b, 'metal', u, 0.95, 0, 0.06, 2.1, 0.08, '#3d5f8c', skip=('bottom',))
        for i in range(9):
            s.box(b, 'paint', -0.05 * (i % 3), 1.95 - i * 0.14, 0.035, 0.75 - 0.1 * (i % 3), 0.035, 0.01, '#4d5968', skip=('back',))
        for i, (x, z) in enumerate(((-3976.9, 1880.3), (-3973.2, 1883.1), (-3969.6, 1885.9))):  # benches, as mapped
            t = Spot(x, z, -0.63 + math.pi, ground(x, z))
            for u in (-0.75, 0.75):
                t.box(b, 'metal', u, 0.2, 0, 0.07, 0.5, 0.45, '#2f5a46', skip=('bottom',))
                t.box(b, 'metal', u, 0.65, -0.2, 0.07, 0.5, 0.07, '#2f5a46')
            for v, y in ((-0.12, 0.46), (0.08, 0.46)):
                t.box(b, 'wood', 0, y, v, 1.7, 0.06, 0.16, '#7d9a78')
            for y in (0.68, 0.86):
                t.box(b, 'wood', 0, y, -0.22, 1.7, 0.12, 0.05, '#7d9a78')
            if hard is not None:
                t.box(hard, 'collision', 0, 0.45, 0, 1.7, 0.9, 0.5)


def patan(detail, ground, solid, data, world, lists):
    data = outlines()
    b, shapes, before = Build(), data['shapes'], set(LIONS)
    hard = solid if detail == 0 else None
    roads = world.near((-4010, 1760, -3860, 1950), 20)
    yaw = fit([tuple(p) for p in shapes['harishankar']], EAST)[1]
    tints = ('#f7dcc4', '#eccdb4', '#e2c0a6', '#f1d6be', '#d9b9a2')
    floor(b, 'herring', PAVED, ground, (3.0, 6.0, 12.0)[detail], roads, lambda i, j: tints[int(chance(i, j) * 5)], holes=(PIT, [(FOUNTAIN[0] + 5.1 * math.cos(k * math.tau / 16), FOUNTAIN[1] + 5.1 * math.sin(k * math.tau / 16)) for k in range(16)]), hard=hard)
    # The drain down the middle of the street and the brick kerb of the temples' side.
    s = Spot(0, 0, yaw, 0)
    beside = lambda by: [(p[0] + s.v[0] * by, p[1] + s.v[1] * by) for p in STREET[:1] + STREET[1:]]
    if detail < 2:
        strip(b, 'paving', beside(-0.2), ground, 0.42, 0, '#dcb79f', top=0.16)
        strip(b, 'paving', beside(-1.1), ground, 0.34, 0, '#e4c4ac', top=0.11)
        strip(b, 'dark', beside(1.2), ground, 0.2, 0.1, '#2a2520')
        strip(b, 'stone', beside(1.42), ground, 0.2, 0.09, STONE_DARK)
        strip(b, 'stone', beside(0.98), ground, 0.2, 0.09, STONE_DARK)

    bhimsen(b, hard, shapes, ground, detail)
    viswanath(b, hard, shapes, ground, detail)
    krishna(b, hard, shapes, ground, detail)
    narayan(b, hard, shapes, ground, detail)
    small_narayan(b, hard, shapes, ground, detail)
    kings_pillar(b, hard, ground, yaw, detail)
    harishankar(b, hard, shapes, ground, detail)
    taleju_bell(b, hard, shapes, ground, detail)
    chyasin(b, hard, shapes, ground, detail)
    bhaidega(b, hard, shapes, ground, detail)
    fountain(b, hard, shapes, ground, detail)

    south_palace(b, hard, data, ground, detail, lists)
    degutale(b, hard, data, ground, detail)
    museum(b, hard, data, ground, detail)
    ledge(b, hard, ground, detail, roads)
    mandap(b, hard, shapes['mandap_north'], ground, detail)
    mandap(b, hard, shapes['mandap_south'], ground, detail)
    manga_hiti(b, hard, shapes, ground, detail)

    small = min(2, detail + 0)
    townhouse(b, hard, shapes['west_b'], ground, 4, '#d9958a', small, seed=1)
    townhouse(b, hard, shapes['west_c'], ground, 4, '#f1ece0', small, seed=2, skirts=(1, 2, 4))
    townhouse(b, hard, shapes['west_d'], ground, 4, '#e9e4d8', small, seed=3, skirts=(1, 3, 4))
    townhouse(b, hard, shapes['north_west_a'], ground, 3, '#f0e2d8', small, 'brick', SOUTH, seed=4)
    townhouse(b, hard, shapes['north_west_b'], ground, 3, '#e6d8ce', small, 'brick', SOUTH, seed=5)
    townhouse(b, hard, shapes['bhimsen_neighbour'][:3] + [shapes['bhimsen_neighbour'][3]] + shapes['bhimsen_neighbour'][4:], ground, 3, '#eadcd2', small, 'brick', 'flat', seed=6, skirts=(1, 3))
    townhouse(b, hard, shapes['hiti_house'], ground, 2, '#f3e6dc', small, 'brick', SOUTH, seed=7)
    townhouse(b, hard, shapes['shops'][1:3] + shapes['shops'][-1:] + shapes['shops'][:1], ground, 1, '#e8d8cc', small, 'brick', EAST, seed=8, skirts=(), storey=3.0)
    townhouse(b, hard, [shapes['shops_south'][i] for i in (0, 1, 2, 3)], ground, 1, '#e8d8cc', small, 'brick', SOUTH, seed=9, skirts=(), storey=2.8)
    # The low tiled houses in the foreground of the user's view, their mapped outlines squared off.
    townhouse(b, hard, SOUTH_WEST[0], ground, 2, '#e6d6ca', max(1, detail), 'brick', SOUTH, seed=10)
    townhouse(b, hard, SOUTH_WEST[1], ground, 2, '#dccabd', max(1, detail), 'brick', EAST, seed=11)
    furniture(b, hard, ground, yaw, detail)
    gather(detail, lists, before)
    if detail == 0:
        lists['flocks'] += [[-3933.8, 1812.3, 3, 60], [-3937.0, 1868.0, 5, 45]]
        lists['trees'] += [[-3899.1, 1893.0, 1.5], [-3889.0, 1868.0, 1.6], [-3880.0, 1862.0, 1.3], [-3903.1, 1914.0, 1.2]]
    return b


def clears(data):
    """Ground where the generated town leaves no house."""
    data = outlines()
    s = data['shapes']
    grown = lambda *names: [moved([tuple(p) for p in s[n]], 0.8) for n in names]
    return ([PAVED, [tuple(p) for p in data['chowks']['south']['outer'][0]], [tuple(p) for p in data['chowks']['museum']['outer'][0]]]
            + [[(-3984.3, 1897.8), (-3979.3, 1891.2), (-3957.4, 1908.9), (-3964.6, 1925.4), (-3976.9, 1919.9), (-3975.2, 1906.1)]]
            + grown('bhimsen', 'degutale', 'octagon', 'west_b', 'west_c', 'west_d', 'north_west_a', 'north_west_b', 'bhimsen_neighbour', 'hiti_house', 'chyasin', 'bhaidega'))
