# Bhaktapur Durbar Square (भक्तपुर दरबार क्षेत्र) and Taumadhi, the square of Nyatapola beside it.
#
# Measured (OpenStreetMap, cut by scripts/make-bhaktapur.py): the outline and angle of every monument
# named in data/bhaktapur.json, Nyatapola's five plinth steps and five roofs with their heights, and the
# heights of the Krishna temple. Shapes, fronts and materials follow dated photos (CREDITS.md).
# ESTIMATED: every other height; the spots of King Bhupatindra Malla's column, the Taleju bell, Vatsala
# Durga, the lion pair and the Betal pavilion, which the map lacks or puts on a lane; how the 55 windows
# are shared between front and ends. Carvings and statues are simplified, not copies.
# The White Gate stands 3 m east of its mapped point, where the lane is narrow enough to pass its piers.
import functools
import json
import math
import temples
from common import Build, DATA, chance, inside
from temples import (LIONS, SHADOW, TIMBER, TIMBER_DARK, WHITE, Spot, beam, boards, cornice, edges_of, fit, lathe, lattice, lion, panel,
                     pinnacle, screen, struts, window)

EAST, SOUTH, WEST, NORTH = math.pi / 2, 0.0, -math.pi / 2, math.pi
CLAY, PALE = '#eba37c', '#fff4dc'  # terracotta, and the warm stone of Vatsala
STONE, STONE_DARK = '#e6dfd0', '#cfc7b8'
OAK, OAK_DARK = '#a8754f', '#7d543a'
GILT, RED = '#d6a743', '#a81d1b'
# Old brown tiles, less red than Basantapur's.
ROOF = '#cdb39c'
EDGE = '#d9a690'  # brick laid flat on the steps of a plinth
roof = functools.partial(temples.roof, tint=ROOF, fringe=RED)
door = functools.partial(temples.door, crest=('wood', '#c08a60'))  # only the Golden Gate is gilt

# The brick-paved ground of Durbar Square and the flagstones of Taumadhi.
DURBAR = [(6146, 1952.5), (6170, 1957), (6184, 1964.5), (6199, 1963.2), (6243.4, 1967.4), (6248.7, 1968.6), (6279, 1971.4), (6283.5, 1964), (6287.8, 1956), (6311, 1956.4),
          (6317.5, 1958), (6309.5, 1976), (6314.6, 1985), (6313.5, 1997.8), (6270, 1984.2), (6267, 1992), (6265, 2003), (6262, 2014.5), (6242.5, 2011),
          (6245, 1996.5), (6239, 1996.8), (6203.4, 1992.2), (6199, 1990.2), (6183, 1990), (6183, 1979.8), (6160, 1978.6), (6146, 1979)]
TAUMADHI = [(6329, 2044), (6313, 2088), (6309, 2100), (6322, 2107), (6345, 2111), (6363, 2103.5), (6367, 2078), (6353, 2073.5), (6361.4, 2046.6), (6340, 2037.4)]
GATE = (6146.6, 1950.6)
COLUMN, BELL, VATSALA = (6242.4, 1981.6), (6249.9, 1981.3), (6248.8, 1988.3)
BETAL = (6352.5, 2106.5)


def outlines():
    return json.load(open(f'{DATA}/bhaktapur.json', encoding='utf8'))


def carpet(b, mat, ring, ground, colour, step, shade, lift=0.045):
    """Paving over a whole square, the lanes that cross it too, with small pieces along its edge."""
    def lay(x, z, w, small):
        corners = [(x, z + w), (x + w, z + w), (x + w, z), (x, z)]
        held = sum(inside(c, ring) for c in corners)
        if held == 4 or (w <= small and inside((x + w / 2, z + w / 2), ring)):
            b.face(mat, [(px, ground(px, pz) + lift, pz) for px, pz in corners], colour, uv=[(px / 1.6, -pz / 1.6) for px, pz in corners], shade=[shade(int(x // step), int(z // step))] * 4)
        elif w > small:
            h = w / 2
            for p, q in ((x, z), (x + h, z), (x, z + h), (x + h, z + h)):
                lay(p, q, h, small)
    x0, z0 = min(p[0] for p in ring), min(p[1] for p in ring)
    for i in range(int((max(p[0] for p in ring) - x0) / step) + 1):
        for j in range(int((max(p[1] for p in ring) - z0) / step) + 1):
            lay(x0 + i * step, z0 + j * step, step, step / 4)


# ---- small shapes -------------------------------------------------------------------------------

def ball(b, mat, centre, size, colour, yaw=0.0, detail=0, lean=0.0):
    """A rounded lump, `size` its half width, half height and half depth; the parts of a statue."""
    around, up = (14, 9) if detail == 0 and max(size) > 0.42 else ((8, 5), (6, 3), (4, 2))[detail]
    c, s, cl, sl = math.cos(yaw), math.sin(yaw), math.cos(lean), math.sin(lean)
    def at(i, j):
        a, t = i * math.tau / around, -math.pi / 2 + j * math.pi / up
        x, y, z = size[0] * math.cos(t) * math.sin(a), size[1] * math.sin(t), size[2] * math.cos(t) * math.cos(a)
        y, z = y * cl - z * sl, y * sl + z * cl
        return (centre[0] + x * c + z * s, centre[1] + y, centre[2] - x * s + z * c)
    for j in range(up):
        for i in range(around):
            q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
            if j == 0:
                q = [q[0], q[2], q[3]]
            elif j == up - 1:
                q = q[:3]
            b.face(mat, q, colour)


def limb(b, mat, p, q, r0, r1, colour, sides=6):
    """A round tapering limb between two points."""
    d = [q[i] - p[i] for i in range(3)]
    n = math.sqrt(sum(v * v for v in d)) or 1
    d = [v / n for v in d]
    a = (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)
    s = (a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0])
    m = math.sqrt(sum(v * v for v in s))
    s = [v / m for v in s]
    t = (d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0])
    ring = lambda o, r: [tuple(o[i] + (s[i] * math.cos(k * math.tau / sides) + t[i] * math.sin(k * math.tau / sides)) * r for i in range(3)) for k in range(sides)]
    low, high = ring(p, r0), ring(q, r1)
    for k in range(sides):
        j = (k + 1) % sides
        b.face(mat, [low[k], low[j], high[j], high[k]], colour)
    b.face(mat, high, colour)


def block(b, spot, u, y, v, w, h, d, mat='stone', colour=STONE_DARK):
    """A pedestal with a foot and a lip."""
    spot.box(b, mat, u, y + h / 2, v, w, h, d, colour, skip=('bottom',))
    spot.box(b, mat, u, y + 0.07, v, w + 0.14, 0.14, d + 0.14, colour, skip=('bottom',))
    spot.box(b, mat, u, y + h - 0.05, v, w + 0.1, 0.12, d + 0.1, colour)


def elephant(b, spot, u, y, v, k, detail, colour=STONE_DARK, mat='stone'):
    at = lambda a, h, c: spot.at(u + a * k, y + h * k, v + c * k)
    size = lambda *s: tuple(q * k for q in s)
    ball(b, mat, at(0, 1.02, -0.12), size(0.42, 0.46, 0.72), colour, spot.yaw, detail)
    ball(b, mat, at(0, 1.28, 0.62), size(0.31, 0.36, 0.33), colour, spot.yaw, detail)
    for a in (-0.24, 0.24):
        for c in (-0.5, 0.32):
            limb(b, mat, at(a, 0, c), at(a, 0.85, c), 0.15 * k, 0.17 * k, colour, 6 if detail == 0 else 4)
    if detail == 2:
        return
    path = [(1.2, 0.86), (0.85, 1.06), (0.45, 1.08), (0.14, 0.98)]
    for (h0, c0), (h1, c1), r in zip(path, path[1:], (0.15, 0.12, 0.09)):
        limb(b, mat, at(0, h0, c0), at(0, h1, c1), r * k, r * 0.8 * k, colour)
    for a in (-1, 1):
        ball(b, mat, at(a * 0.36, 1.22, 0.5), size(0.07, 0.3, 0.22), colour, spot.yaw + a * 0.35, detail)
        limb(b, mat, at(a * 0.14, 1.0, 0.86), at(a * 0.17, 0.86, 1.14), 0.04 * k, 0.02 * k, PALE, 4)
    # the saddle cloth and its girth
    ball(b, mat, at(0, 1.13, -0.12), size(0.45, 0.4, 0.44), STONE, spot.yaw, detail)
    ball(b, mat, at(0, 1.58, -0.12), size(0.24, 0.1, 0.24), colour, spot.yaw, detail)


def beast(b, spot, u, y, v, k, detail, wings=False, horns=False, colour=STONE_DARK):
    """A seated animal: a griffin with its wings, or a bull calf."""
    at = lambda a, h, c: spot.at(u + a * k, y + h * k, v + c * k)
    size = lambda *s: tuple(q * k for q in s)
    ball(b, 'stone', at(0, 0.45, -0.25), size(0.34, 0.42, 0.46), colour, spot.yaw, detail)
    ball(b, 'stone', at(0, 0.82, 0.12), size(0.3, 0.52, 0.32), colour, spot.yaw, detail, -0.35)
    ball(b, 'stone', at(0, 1.4, 0.3), size(0.25, 0.27, 0.27), colour, spot.yaw, detail)
    if detail == 2:
        return
    ball(b, 'stone', at(0, 1.33, 0.56), size(0.12, 0.12, 0.17), colour, spot.yaw, detail)
    for a in (-1, 1):
        limb(b, 'stone', at(a * 0.2, 0, 0.4), at(a * 0.2, 0.8, 0.26), 0.1 * k, 0.12 * k, colour)
        ball(b, 'stone', at(a * 0.32, 0.22, -0.1), size(0.13, 0.22, 0.36), colour, spot.yaw, detail)
        if horns:
            limb(b, 'stone', at(a * 0.13, 1.58, 0.28), at(a * 0.26, 1.84, 0.32), 0.05 * k, 0.02 * k, colour, 4)
        else:
            limb(b, 'stone', at(a * 0.15, 1.58, 0.26), at(a * 0.2, 1.8, 0.2), 0.08 * k, 0.02 * k, colour, 4)
        if wings:
            q = [at(a * 0.3, 0.7, 0.05), at(a * 0.42, 0.75, -0.55), at(a * 0.4, 1.45, -0.62), at(a * 0.3, 1.25, -0.05)]
            b.face('stone', q, colour)
            b.face('stone', q[::-1], colour)


def wrestler(b, spot, u, y, v, k, detail, colour=STONE, snout=False, club=1):
    """A kneeling giant (Jayamel and Phattu at Nyatapola), or a seated guardian goddess with an animal's face."""
    at = lambda a, h, c: spot.at(u + a * k, y + h * k, v + c * k)
    size = lambda *s: tuple(q * k for q in s)
    ball(b, 'stone', at(0, 0.62, -0.1), size(0.42, 0.42, 0.36), colour, spot.yaw, detail)
    ball(b, 'stone', at(0, 1.12, -0.08), size(0.46, 0.4, 0.3), colour, spot.yaw, detail)
    ball(b, 'stone', at(0, 1.72, 0.0), size(0.27, 0.31, 0.28), colour, spot.yaw, detail)
    if detail == 2:
        return
    lathe(b, 'stone', at(0, 1.86, -0.02), [(0.31 * k, 0), (0.32 * k, 0.09 * k), (0.24 * k, 0.2 * k), (0.1 * k, 0.3 * k), (0.0, 0.42 * k)], 8, STONE_DARK)
    if snout:
        ball(b, 'stone', at(0, 1.64, 0.28), size(0.14, 0.12, 0.16), colour, spot.yaw, detail)
    else:
        ball(b, 'stone', at(0, 1.62, 0.25), size(0.17, 0.04, 0.05), STONE_DARK, spot.yaw, detail)  # the moustache
    for a in (-1, 1):
        # one knee up, the other on the ground
        knee, foot = (at(a * 0.42, 0.72, 0.52), at(a * 0.4, 0.05, 0.56)) if a == club else (at(a * 0.55, 0.22, 0.5), at(a * 0.35, 0.12, -0.35))
        limb(b, 'stone', at(a * 0.22, 0.42, 0.0), knee, 0.2 * k, 0.17 * k, colour)
        limb(b, 'stone', knee, foot, 0.16 * k, 0.12 * k, colour)
        elbow, hand = at(a * 0.62, 0.98, 0.12), at(a * 0.42, 0.82, 0.5)
        limb(b, 'stone', at(a * 0.42, 1.36, -0.05), elbow, 0.15 * k, 0.12 * k, colour)
        limb(b, 'stone', elbow, hand, 0.12 * k, 0.1 * k, colour)
        ball(b, 'stone', at(a * 0.3, 1.66, 0.0), size(0.05, 0.12, 0.07), colour, spot.yaw, detail)
    limb(b, 'stone', at(club * 0.42, 0.7, 0.55), at(club * 0.5, 1.75, 0.35), 0.05 * k, 0.12 * k, STONE_DARK)


def finial(b, at, size, mat='gilt', colour=GILT, sides=8):
    lathe(b, mat, at, [(r * size, h * size) for r, h in ((0.5, 0), (0.54, 0.14), (0.3, 0.26), (0.46, 0.5), (0.26, 0.76), (0.14, 0.84), (0.24, 1.0), (0.08, 1.2), (0.02, 1.75), (0, 1.8))], sides, colour)


# ---- plinths and stairs ---------------------------------------------------------------------------

def flight(b, hard, spot, wide, front, back, top, detail, mat='stone', colour=STONE, rail=True):
    """Steps from the ground at `front` up to `top` at `back`, with sloping stone sides."""
    n = max(2, round(top / 0.24))
    if detail == 2:
        n = max(2, n // 3)
    run = (front - back) / n
    for i in range(n):
        h = (i + 1) * top / n
        spot.box(b, mat, 0, h / 2, front - run * (i + 0.5), wide, h, run + 0.02, colour if i % 2 else '#c4bbaa', skip=('bottom', 'back'))
    if rail:
        for side in (-1, 1):
            beam(b, 'stone', spot.at(side * (wide / 2 + 0.17), 0.1, front), spot.at(side * (wide / 2 + 0.17), top + 0.1, back), 0.32, STONE_DARK)
    if hard is not None:  # walked up as a slope: single steps this steep would stop a walker's knees
        w = wide / 2
        hard.face('collision', [spot.at(-w, -0.05, front + 0.05), spot.at(w, -0.05, front + 0.05), spot.at(w, top, back), spot.at(-w, top, back)])


def climb(b, hard, spot, wide, fronts, slope, detail, **look):
    """A flight that clears every step of a plinth, `fronts` being how far out and how high each is, and the
    landing behind it. Returns where it starts."""
    top = fronts[-1][1]
    back = max(v - max(0, top - y - 0.12) / slope for v, y in fronts)
    foot = back + top / slope
    flight(b, hard, spot, wide, foot, back, top, detail, **look)
    if back > fronts[-1][0]:
        v = (back + fronts[-1][0]) / 2
        spot.box(b, look.get('mat', 'stone'), 0, top / 2, v, wide + 0.64, top, back - fronts[-1][0] + 0.02, look.get('colour', STONE_DARK), skip=('bottom', 'back'))
        if hard is not None:  # level from the head of the stairs; an upright face there would stop a walker
            w = wide / 2 + 0.32
            hard.face('collision', [spot.at(-w, top, back), spot.at(w, top, back), spot.at(w, top, fronts[-1][0] - 0.3), spot.at(-w, top, fronts[-1][0] - 0.3)])
    return foot


def terrace(b, hard, spot, w, d, y0, y1, detail, mat='oldbrick', lip=EDGE, shift=(0, 0), courses=True):
    """One step of a plinth: brick between a stone foot and a stone edge."""
    u, v = shift
    h = y1 - y0
    # Flush, so that the edge is one with the wall and settle.mjs does not carry it down to the ground.
    spot.box(b, mat, u, (y0 + y1) / 2 - 0.06, v, w, h - 0.12, d, WHITE if mat != 'stone' else PALE, skip=('bottom', 'top'))
    spot.box(b, 'paving' if mat != 'stone' else 'stone', u, y1 - 0.06, v, w, 0.12, d, lip, skip=('bottom',))
    if detail == 0 and courses and h > 0.7:
        spot.box(b, 'stone', u, y0 + 0.1, v, w + 0.14, 0.2, d + 0.14, STONE_DARK, skip=('bottom',))
        spot.box(b, mat, u, y1 - 0.24, v, w + 0.09, 0.09, d + 0.09, '#e6cdbf' if mat != 'stone' else PALE, skip=('bottom',))
    if hard is not None:
        spot.box(hard, 'collision', u, (y0 + y1) / 2, v, w, h, d)


# ---- timber and brick storeys -----------------------------------------------------------------------

def walls(b, hard, spot, hw, hd, y, h, detail, mat='brick', colour=WHITE):
    spot.box(b, mat, 0, y + h / 2, 0, hw * 2, h, hd * 2, colour, skip=('bottom', 'top'))
    if hard is not None:
        spot.box(hard, 'collision', 0, y + h / 2, 0, hw * 2, h, hd * 2)
    for side in range(4):
        s = spot.turned(side)
        half, out = (hw, hd) if side % 2 == 0 else (hd, hw)
        s.box(b, 'wood', 0, y + 0.1, out + 0.05, half * 2 + 0.2, 0.2, 0.12, TIMBER)
        s.box(b, 'wood', 0, y + h - 0.13, out + 0.07, half * 2 + 0.24, 0.26, 0.17, TIMBER_DARK)
        if detail < 2:
            s.box(b, 'brick', 0, y + h - 0.34, out + 0.04, half * 2 + 0.1, 0.12, 0.1, '#ecd6ca')
            for corner in (-1, 1):
                s.box(b, 'wood', corner * half, y + h / 2, out, 0.2, h, 0.2, TIMBER)


def sides(spot, hw, hd):
    for side in range(4):
        yield side, spot.turned(side), (hw if side % 2 == 0 else hd), (hd if side % 2 == 0 else hw)


def row(b, s, half, out, y, h, n, detail, gilt=False, fill=0.55):
    for i in range(n):
        w = 2 * half / n
        window(b, s, -half + (i + 0.5) * w, y, out, min(1.0, w * fill), h, detail, gilt)


def post(b, s, u, y, v, h, detail, mat='wood', colour=OAK, thick=0.3):
    """A carved pillar: square foot, slimmer waist, and long bracket arms under the beam."""
    dark = OAK_DARK if mat == 'wood' else colour
    if detail == 2:
        s.box(b, mat, u, y + h / 2, v, thick, h, thick, colour, skip=('top', 'bottom'))
        return
    s.box(b, 'stone', u, y + 0.1, v, thick * 1.5, 0.2, thick * 1.5, STONE_DARK)
    s.box(b, mat, u, y + h * 0.22, v, thick, h * 0.44, thick, colour, skip=('bottom',))
    if detail == 0:
        lathe(b, mat, s.at(u, y + h * 0.42, v), [(thick * 0.62, 0), (thick * 0.4, h * 0.06), (thick * 0.5, h * 0.14), (thick * 0.36, h * 0.24), (thick * 0.55, h * 0.32), (thick * 0.55, h * 0.36)], 8, colour)
    else:
        s.box(b, mat, u, y + h * 0.6, v, thick * 0.75, h * 0.38, thick * 0.75, colour, skip=('top', 'bottom'))
    s.box(b, mat, u, y + h - 0.34, v, thick * 2.0, 0.2, thick, dark)
    s.box(b, mat, u, y + h - 0.13, v, thick * 3.6, 0.2, thick, colour)


def arcade(b, s, u0, u1, y, v, h, n, detail, mat='wood', colour=OAK, thick=0.3, hard=None, scallop=True):
    """A row of pillars carrying a beam, with cusped arches between them."""
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        post(b, s, u, y, v, h, detail, mat, colour, thick)
        if hard is not None:
            s.box(hard, 'collision', u, y + 1.1, v, thick, 2.2, thick)
    s.box(b, mat, (u0 + u1) / 2, y + h + 0.13, v, abs(u1 - u0) + thick * 1.6, 0.28, thick * 1.2, OAK_DARK if mat == 'wood' else colour)
    if scallop and detail == 0:
        w = (u1 - u0) / n
        for i in range(n):
            a, c = u0 + i * w + thick * 0.45, u0 + (i + 1) * w - thick * 0.45
            m = 7
            for k in range(m):
                p, q = a + (c - a) * k / m, a + (c - a) * (k + 1) / m
                drop = lambda x: 0.14 + 0.5 * abs(2 * (x - a) / (c - a) - 1) ** 2.2
                face = [s.at(p, y + h - drop(p), v + 0.05), s.at((p + q) / 2, y + h - drop((p + q) / 2) - 0.07, v + 0.05), s.at(q, y + h - drop(q), v + 0.05), s.at(q, y + h, v + 0.05), s.at(p, y + h, v + 0.05)]
                b.face(mat, face, colour)
                b.face(mat, face[::-1], colour)


def dressed(b, spot, hw, hd, y, iw, idp, rise, reach, wall, detail, hip=True):
    """A roof with its struts; wall: the half sizes of the storey that carries it."""
    struts(b, spot, wall[0], wall[1], y, reach, detail)
    roof(b, spot, hw, hd, y, iw, idp, rise, detail, hip)


# ---- the temples ----------------------------------------------------------------------------------

def nyatapola(b, hard, data, ground, detail, lists):
    """Five plinth steps, five roofs (1702), as mapped piece by piece; the stairs with their five pairs of
    guardians on the south, each ten times as strong as the pair below."""
    centre, yaw, _, _ = fit([tuple(p) for p in data['steps'][-1]['ring']], SOUTH)
    s = Spot(centre[0], centre[1], yaw, ground(*centre))
    y, fronts = 0.0, []
    for k, step in enumerate(data['steps']):
        c, _, w, d = fit([tuple(p) for p in step['ring']], yaw)
        dx, dz = c[0] - centre[0], c[1] - centre[1]
        shift = (dx * s.u[0] + dz * s.u[1], dx * s.v[0] + dz * s.v[1])
        terrace(b, hard, s, w, d, y - (0.4 if k == 0 else 0), step['top'], detail, shift=shift)
        y = step['top']
        fronts.append((shift[1] + d / 2, y))
    wide = 2.7
    climb(b, hard, s, wide, fronts, 0.95, detail)
    # The guardians stand on blocks up the sides of the stairs.
    for k, side in ((k, side) for k in range(5) for side in (-1, 1)):
        u = side * (wide / 2 + 1.15)
        if k == 0:
            v, level, base = fronts[0][0] + 1.35, 0.95, -0.2
        else:
            v, level, base = fronts[k - 1][0] - 0.45, fronts[k - 1][1] + 0.3, fronts[k - 2][1] if k > 1 else 0.0
        block(b, s, u, base, v, 1.35, level - base, 1.75, colour=STONE_DARK)
        if hard is not None:
            s.box(hard, 'collision', u, (base + level) / 2 + 0.4, v, 1.35, level - base + 0.8, 1.75)
        if k == 0:
            wrestler(b, s, u, level, v, 1.15, detail, club=side)
        elif k == 1:
            elephant(b, s, u, level, v - 0.1, 0.98, detail)
        elif k == 2:
            if detail == 0:
                lion(b, s, u, level, v, 1.15)
        elif k == 3:
            beast(b, s, u, level, v, 0.9, detail, wings=True)
        else:
            wrestler(b, s, u, level, v, 0.72, detail, snout=True, club=side)
    # The hall: a brick core with carved doors inside a ring of pillars.
    top = y
    hw, hd = 4.7, 5.4  # the mapped upper wall, 9.4 by 10.8
    walls(b, hard, s, hw * 0.7, hd * 0.7, top, 3.2, detail, colour=WHITE)
    for side, q, half, out in sides(s, hw, hd):
        door(b, q, top + 0.2, out * 0.7, 1.5, 2.2, detail)
        if detail < 2:
            for x in (-1, 1):
                window(b, q, x * half * 0.45, top + 0.9, out * 0.7, 0.75, 1.1, detail)
        arcade(b, q, -half, half, top, out, 2.75, 5 if side % 2 == 0 else 6, detail, hard=hard)
    # The map draws the middle roofs wider than head-on photos show them.
    size = [fit([tuple(p) for p in r['ring']], yaw)[2:] for r in data['roofs']]
    size = [(w * k, d * k) for (w, d), k in zip(size, (1.0, 0.93, 0.86, 0.92, 1.0))]
    # The upper wall over the pillars, and the roofs one above another.
    y = top + 3.0
    walls(b, None, s, hw, hd, y, data['roofs'][0]['eave'] - y, detail)
    for _, q, half, out in sides(s, hw, hd):
        row(b, q, half, out, y + 0.75, 1.1, 7 if half < 5 else 8, detail)
    for k, r in enumerate(data['roofs']):
        w, d = size[k]
        last = k == len(data['roofs']) - 1
        eave, height = r['eave'], r['rise']
        ew, ed = w / 2, d / 2
        if last:
            iw, idp, rise = 0.2, 0.2, height
        else:
            nw, nd = size[k + 1]
            iw, idp = nw / 2 * 0.53, nd / 2 * 0.53
            rise = height * (1 - iw / ew)
        dressed(b, s, ew, ed, eave, iw, idp, rise, ew - hw, (hw, hd), detail)
        if not last:
            hw, hd = iw, idp
            y = eave + rise
            tall = data['roofs'][k + 1]['eave'] - y
            walls(b, None, s, hw, hd, y - 0.1, tall + 0.1, detail)
            for _, q, half, out in sides(s, hw, hd):
                row(b, q, half, out, y + 0.35, max(0.5, tall - 0.95), max(2, int(half * 2 / 1.25)), detail)
        else:
            pinnacle(b, s.at(0, eave + rise - 0.1, 0), 0.8)
    # The four Ganesh shrines at the corners of the lowest step.
    w, d = 21.7, 26.7
    for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        little_shrine(b, hard, s.at(a * (w / 2 - 1.3), data['steps'][0]['top'], c * (d / 2 - 1.3) + 0), s.yaw, detail, 0.8)


def little_shrine(b, hard, at, yaw, detail, k=1.0, mat='stone', colour=STONE, dome=False):
    """A shrine a person high: a niche on a stepped foot, under a small spire or dome."""
    s = Spot(at[0], at[2], yaw, at[1])
    # One piece from foot to eave, so that settle.mjs does not carry the eave down over the niches.
    outline = [(0.8, -0.1), (0.8, 0.28), (0.7, 0.34), (0.7, 0.44), (0.575, 0.5), (0.575, 1.56), (0.66, 1.62), (0.75, 1.66), (0.75, 1.8), (0.5, 1.84)]
    for (r0, y0), (r1, y1) in zip(outline, outline[1:]):
        for q in range(4):
            t = s.turned(q)
            b.face(mat, [t.at(-r0 * k, y0 * k, r0 * k), t.at(r0 * k, y0 * k, r0 * k), t.at(r1 * k, y1 * k, r1 * k), t.at(-r1 * k, y1 * k, r1 * k)], colour)
    if detail < 2:
        for q in range(4):
            t = s.turned(q)
            t.box(b, 'dark', 0, 0.98 * k, 0.6 * k, 0.5 * k, 0.8 * k, 0.03, SHADOW, skip=('back',))
            for x in (-1, 1):
                t.box(b, mat, x * 0.36 * k, 0.98 * k, 0.62 * k, 0.13 * k, 0.95 * k, 0.13 * k, colour)
    if dome:
        lathe(b, mat, s.at(0, 1.78 * k, 0), [(0.72 * k, 0), (0.75 * k, 0.25 * k), (0.62 * k, 0.55 * k), (0.34 * k, 0.8 * k), (0.1 * k, 0.92 * k)], 12 if detail == 0 else 6, colour)
        finial(b, s.at(0, 2.66 * k, 0), 0.3 * k, mat, colour)
    else:
        spire(b, mat, s, 1.78 * k, 1.3 * k, 0.6 * k, colour, max(1, detail))
        finial(b, s.at(0, 3.02 * k, 0), 0.32 * k)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.9 * k, 0, 1.6 * k, 1.8 * k, 1.6 * k)


def spire(b, mat, spot, y, h, r, colour, detail, top=0.26, ribs=True, lip=0.985):
    """The curved tower of a shikhara: a square with bands standing out from its faces, drawn in towards
    the top, with a flat fluted cushion on it."""
    # One side of the plan, from corner to corner: how far along, how far out.
    side = [(-0.8, 0.8), (-0.8, 0.88), (-0.42, 0.88), (-0.42, 1.0), (0.42, 1.0), (0.42, 0.88), (0.8, 0.88)] if ribs and detail < 2 else [(-0.86, 0.86)]
    plan = []
    for q in range(4):
        c, s = math.cos(q * math.pi / 2), math.sin(q * math.pi / 2)
        plan += [(u * c + v * s, -u * s + v * c) for u, v in side]
    n = (11, 6, 3)[detail]
    rings = []
    for k in range(n + 1):
        t = k / n
        size = r * (top + (1 - top) * (1 - t ** 2.1) ** 0.85)
        rings.append((size, y + h * t))
    for k in range(n):
        (r0, y0), (r1, y1) = rings[k], rings[k + 1]
        # In front of each course a thin lip, so that the courses catch the light.
        bands = [(r0, y0, r0 * lip, y1 - 0.12 * h / n), (r0 * lip, y1 - 0.12 * h / n, r1, y1)] if detail == 0 else [(r0, y0, r1, y1)]
        for a, ya, c, yc in bands:
            for i in range(len(plan)):
                p, q = plan[i], plan[(i + 1) % len(plan)]
                b.face(mat, [spot.at(p[0] * a, ya, p[1] * a), spot.at(q[0] * a, ya, q[1] * a), spot.at(q[0] * c, yc, q[1] * c), spot.at(p[0] * c, yc, p[1] * c)], colour)
    e = rings[-1][0]
    b.face(mat, [spot.at(p[0] * e, y + h, p[1] * e) for p in plan], colour)
    lathe(b, mat, spot.at(0, y + h - 0.02, 0), [(e * 0.7, 0), (e * 1.15, 0.1 * r), (e * 1.2, 0.2 * r), (e * 0.8, 0.32 * r), (e * 0.5, 0.36 * r)], (14, 8, 6)[detail], colour)


def kiosk(b, spot, u, y, v, k, mat, colour, detail, side=0):
    """A little pillared niche with its own small spire, standing out from a shikhara."""
    s = Spot(*[spot.at(u, 0, v)[i] for i in (0, 2)], spot.yaw + side * math.pi / 2, spot.base)
    s.box(b, mat, 0, y + 0.1 * k, 0, 1.5 * k, 0.2 * k, 1.3 * k, colour)
    s.box(b, mat, 0, y + 0.75 * k, -0.15 * k, 0.9 * k, 1.1 * k, 0.9 * k, colour)
    if detail < 2:
        s.box(b, 'dark', 0, y + 0.7 * k, 0.32 * k, 0.45 * k, 0.8 * k, 0.03, SHADOW, skip=('back',))
        for x in (-1, 1):
            s.box(b, mat, x * 0.52 * k, y + 0.75 * k, 0.5 * k, 0.16 * k, 1.1 * k, 0.16 * k, colour)
    s.box(b, mat, 0, y + 1.38 * k, 0, 1.6 * k, 0.18 * k, 1.45 * k, colour)
    if detail < 2:
        b.face(mat, [s.at(-0.7 * k, y + 1.47 * k, 0.6 * k), s.at(0.7 * k, y + 1.47 * k, 0.6 * k), s.at(0.35 * k, y + 1.85 * k, 0.55 * k), s.at(0, y + 2.05 * k, 0.55 * k), s.at(-0.35 * k, y + 1.85 * k, 0.55 * k)], colour)
    spire(b, mat, s, y + 1.46 * k, 1.05 * k, 0.6 * k, colour, max(1, detail))
    finial(b, s.at(0, y + 2.6 * k, 0), 0.3 * k, mat, colour, 6)


def canopy(b, spot, u, y, v, k, mat, colour, detail):
    """A corner pavilion: four posts and a dome."""
    if detail < 2:
        for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            spot.box(b, mat, u + a * 0.4 * k, y + 0.45 * k, v + c * 0.4 * k, 0.15 * k, 0.9 * k, 0.15 * k, colour, skip=('top', 'bottom'))
        spot.box(b, mat, u, y + 0.45 * k, v, 0.42 * k, 0.9 * k, 0.42 * k, colour, skip=('top', 'bottom'))
    else:
        spot.box(b, mat, u, y + 0.45 * k, v, 0.8 * k, 0.9 * k, 0.8 * k, colour, skip=('bottom',))
    spot.box(b, mat, u, y + 0.95 * k, v, 1.2 * k, 0.14 * k, 1.2 * k, colour)
    lathe(b, mat, spot.at(u, y + 1.0 * k, v), [(0.52 * k, 0), (0.56 * k, 0.2 * k), (0.42 * k, 0.45 * k), (0.2 * k, 0.6 * k), (0.28 * k, 0.72 * k), (0.12 * k, 0.86 * k), (0.16 * k, 1.0 * k), (0.02 * k, 1.35 * k)], (10, 6, 4)[detail], colour)


def shikhara(b, hard, spot, y, hall, h, tower, mat, colour, detail, trim=None, pillars=3, corner=0.85, niches=1.0, porch=True, girth=0.6, crown=0.26, lip=0.985):
    """A shikhara: the pillared hall with half width `hall` and height h, pavilions on its corners, niches
    on its sides, and the curved tower. Returns the height of the top."""
    trim = trim or colour
    tm = 'stone'
    core = hall * 0.62
    spot.box(b, mat, 0, y + h / 2, 0, core * 2, h, core * 2, colour, skip=('bottom', 'top'))
    if hard is not None:
        spot.box(hard, 'collision', 0, y + h / 2, 0, core * 2, h, core * 2)
    for _, s, half, out in sides(spot, hall, hall):
        if detail < 2:
            s.box(b, 'dark', 0, y + h * 0.4, core + 0.02, core * 0.62, h * 0.72, 0.04, SHADOW, skip=('back',))
            for x in (-1, 1):
                s.box(b, tm, x * core * 0.42, y + h * 0.4, core + 0.07, 0.16, h * 0.78, 0.16, trim)
            s.box(b, tm, 0, y + h * 0.82, core + 0.08, core * 1.2, 0.16, 0.2, trim)
        if porch:
            arcade(b, s, -half + 0.15, half - 0.15, y, out - 0.15, h - 0.28, pillars, detail, tm, trim, 0.24, hard=hard)
    # A deep moulded eave in three courses, the widest in the middle.
    for grow, low, tall in ((0.12, 0.0, 0.2), (0.42, 0.2, 0.16), (0.2, 0.36, 0.2)):
        spot.box(b, tm, 0, y + h + low + tall / 2, 0, (hall + grow) * 2, tall, (hall + grow) * 2, trim)
    if detail == 0:
        for _, s, half, out in sides(spot, hall, hall):  # leaf tips along the eave
            n = int(half * 2 / 0.4)
            for i in range(n):
                u = -half + (i + 0.5) * 2 * half / n
                b.face(tm, [s.at(u - 0.15, y + h + 0.36, out + 0.36), s.at(u + 0.15, y + h + 0.36, out + 0.36), s.at(u, y + h + 0.62, out + 0.3)], trim)
    y += h + 0.56
    small = detail if hall > 2 else min(2, detail + 1)  # the little ones need less
    if corner:
        for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            canopy(b, spot, a * (hall - 0.5 * corner), y, c * (hall - 0.5 * corner), corner, tm, trim, small)
    r = hall * girth
    spot.box(b, mat, 0, y + 0.5, 0, r * 2.1, 1.0, r * 2.1, colour, skip=('bottom',))
    if niches:
        for side in range(4):
            q = spot.turned(side)
            kiosk(b, q, 0, y, r + 0.3 * niches, niches, tm, trim, small)
    if niches and detail == 0:  # and a second, smaller storey of them against the tower
        for side in range(4):
            q = spot.turned(side)
            kiosk(b, q, 0, y + 2.3 * niches, r * 0.86, niches * 0.62, tm, trim, 1)
    spire(b, mat, spot, y + 0.9, tower, r, colour, detail, top=crown, lip=lip)
    top = y + 0.9 + tower + 0.36 * r
    return top


def vatsala(b, hard, ground, detail, lists):
    """Vatsala Durga, the stone shikhara that fell in 2015 and was put up again: three broad steps, a hall
    open on every side, and stairs to the west between pairs of beasts."""
    s = Spot(VATSALA[0], VATSALA[1], WEST + 0.09, ground(*VATSALA))
    for k, (w, y0, y1) in enumerate(((8.7, -0.3, 0.75), (7.6, 0.75, 1.5), (6.6, 1.5, 2.15))):
        terrace(b, hard, s, w, w, y0, y1, detail, 'stone', PALE)
    flight(b, hard, s, 1.9, 6.0, 3.3, 2.15, detail, 'stone', PALE)
    for side in (-1, 1):
        for v, y, kind in ((5.35, 0.0, 'elephant'), (4.15, 0.75, 'lion'), (3.45, 1.5, 'lion')):
            u = side * 1.75
            if kind == 'elephant':
                block(b, s, u, 0, v, 0.85, 0.7, 1.4, colour=PALE)
                elephant(b, s, u, 0.7, v, 0.72, detail, PALE)
                if hard is not None:
                    s.box(hard, 'collision', u, 0.8, v, 0.85, 1.6, 1.4)
            elif detail == 0:
                lion(b, s, u, y, v - 0.1, 0.75)
    top = shikhara(b, hard, s, 2.15, 2.75, 3.0, 8.0, 'stone', PALE, detail, corner=1.05, niches=1.1, pillars=3, girth=0.68)
    finial(b, s.at(0, top - 0.1, 0), 0.95)
    lathe(b, 'gilt', s.at(0, top + 1.4, 0), [(0.02, 0), (0.24, 0.05), (0.05, 0.3), (0.0, 0.6)], 8)
    # The "bell of barking dogs", in its stone frame on the platform.
    for u in (-0.55, 0.55):
        s.box(b, 'stone', u - 3.4, 2.0, -2.2 + 5.0, 0.18, 2.5, 0.18, PALE)
    s.box(b, 'stone', -3.4, 3.3, 2.8, 1.5, 0.18, 0.3, PALE)
    lathe(b, 'metal', s.at(-3.4, 2.3, 2.8), [(0.36, 0), (0.31, 0.12), (0.26, 0.5), (0.1, 0.72), (0.04, 0.9)], 10, '#6b5a35')


def siddhi(b, hard, shapes, ground, detail, lists):
    """Siddhi Laxmi: a slim stone shikhara on steep steps, a pair of attendants on each."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['siddhi']], SOUTH)
    s = Spot(c[0], c[1] - 0.3, yaw, ground(*c))  # a little back from the lane its stairs would reach
    steps = ((0, 0.8), (0.5, 1.5), (0.95, 2.15), (1.35, 2.7))
    y = -0.3
    for inset, top in steps:
        terrace(b, hard, s, w - inset * 1.7, d - inset * 1.2 + 0.0, y, top, detail, 'stone', '#e9dfca', shift=(0, -inset * 0.55), courses=False)
        y = top
    front = d / 2
    climb(b, None, s, 1.1, [(front - inset * 1.15, top) for inset, top in steps], 2.2, detail, colour='#e9dfca', rail=False)
    for k, (inset, top) in enumerate(steps[:4]):
        v = front - inset * 1.15 - 0.32
        for side in (-1, 1):
            u = side * 0.98
            if k == 0:
                wrestler(b, s, u, top - 0.2, v, 0.42, detail, club=side)
            elif k == 1:
                beast(b, s, u, top - 0.05, v, 0.5, detail, horns=True)
            elif k == 2:
                beast(b, s, u, top - 0.05, v, 0.48, detail, wings=True)
            elif detail == 0:
                lion(b, s, u, top - 0.05, v, 0.5)
    t = Spot(*[s.at(0, 0, -0.75)[i] for i in (0, 2)], yaw, s.base)
    top = shikhara(b, hard, t, y, 1.45, 2.3, 5.2, 'stone', '#f6ebd3', detail, corner=0.55, niches=0.5, pillars=1, girth=0.74, crown=0.34, lip=1.06)
    finial(b, t.at(0, top - 0.08, 0), 0.7)


def clay_shikhara(b, hard, spot, w, d, base, hall, h, tower, detail, corner=0.8, niches=1.1, pillars=2):
    """A brick shikhara with terracotta trim on its low steps."""
    y = -0.3
    for k, (inset, top) in enumerate(base):
        terrace(b, hard, spot, w - inset * 2, d - inset * 2, y, top, detail, 'brick', '#f0cdb8', courses=k == 0)
        y = top
    top = shikhara(b, hard, spot, y, hall, h, tower, 'brick', '#f2d2bf', detail, trim=CLAY, corner=corner, niches=niches, pillars=pillars)
    finial(b, spot.at(0, top - 0.1, 0), 0.7)
    return top


def fasidega(b, hard, shapes, ground, detail, lists):
    """Fasidega (Silu Mahadev): the high stepped plinth with elephants, lions and cows up its stairs, and
    the terracotta shikhara that has taken the place of the white dome lost in 2015."""
    c = (6299.4, 1944.5)
    s = Spot(c[0], c[1], fit([tuple(p) for p in shapes['fasidega']], SOUTH)[1], ground(*c))
    y = -0.3
    steps = ((21.6, 2.0), (18.9, 3.6), (14.9, 4.8), (11.0, 5.6))  # as mapped
    for w, top in steps:
        terrace(b, hard, s, w, w, y, top, detail)
        y = top
    wide = 2.6
    climb(b, hard, s, wide, [(w / 2, top) for w, top in steps], 0.95, detail)
    for side in (-1, 1):
        u = side * (wide / 2 + 1.1)
        for k, (v, level, low) in enumerate(((11.6, 0.9, -0.2), (9.9, 2.4, 0.0), (8.0, 4.0, 2.0))):
            block(b, s, u, low, v, 1.3, level - low, 1.9, colour=STONE_DARK)
            if hard is not None:
                s.box(hard, 'collision', u, (low + level) / 2 + 0.4, v, 1.3, level - low + 0.8, 1.9)
            if k == 0:
                elephant(b, s, u, level, v - 0.1, 1.15, detail)
            elif k == 1:
                if detail == 0:
                    lion(b, s, u, level, v, 1.1)
            else:
                beast(b, s, u, level, v, 0.95, detail, horns=True)
    top = shikhara(b, hard, s, y, 3.4, 3.3, 8.2, 'brick', '#f2d2bf', detail, trim=CLAY, corner=0.95, niches=1.1, pillars=3, girth=0.76, crown=0.4)
    finial(b, s.at(0, top - 0.1, 0), 0.95)


def two_roofs(b, hard, spot, plan, detail, name):
    """A two-roofed temple of brick and timber, on low steps: the forms of the Krishna temple and Yaksheswor."""
    y = -0.3
    for k, (w, d, top) in enumerate(plan['steps']):
        terrace(b, hard, spot, w, d, y, top, detail, lip=EDGE)
        y = top
    hw, hd = plan['walls']
    h1 = plan['eave'] - y
    walls(b, hard, spot, hw, hd, y, h1, detail)
    low = min(3.2, h1 * 0.58)
    for side, s, half, out in sides(spot, hw, hd):
        # The ground floor's screen of carved doors, and the row of windows over it.
        if detail < 2:
            s.box(b, 'wood', 0, y + low * 0.5, out + 0.08, half * 1.15, low * 0.94, 0.16, OAK_DARK, skip=('back',))
        for x in (-1, 0, 1):
            wide = min(1.25, half * 0.32)
            q = Spot(*[s.at(x * half * 0.37, 0, 0)[i] for i in (0, 2)], s.yaw, s.base)
            door(b, q, y + 0.12, out + 0.16, wide, low - 0.95, max(detail, 0 if x == 0 else 1))
        for x in (-1, 1):
            window(b, s, x * half * 0.8, y + 0.95, out, min(0.7, half * 0.2), 1.0, detail)
        s.box(b, 'wood', 0, y + low + 0.12, out + 0.1, half * 2 + 0.3, 0.22, 0.24, OAK)
        row(b, s, half, out, y + low + 0.5, max(0.6, h1 - low - 1.0), 5, detail, fill=0.62)
    ew, ed = plan['spread']
    iw, idp = plan['upper']
    dressed(b, spot, ew, ed, plan['eave'], iw, idp, plan['rise'], ew - hw, (hw, hd), detail)
    y = plan['eave'] + plan['rise']
    h2 = plan['second'] - y
    walls(b, None, spot, iw, idp, y - 0.1, h2 + 0.1, detail)
    for _, s, half, out in sides(spot, iw, idp):
        row(b, s, half, out, y + 0.35, max(0.5, h2 - 0.9), 3, detail)
    uw, ud = plan['cap']
    dressed(b, spot, uw, ud, plan['second'], 0.2, 0.2, plan['peak'], uw - iw, (iw, idp), detail)
    pinnacle(b, spot.at(0, plan['second'] + plan['peak'] - 0.12, 0), 0.85)


def chyasilin(b, hard, shapes, ground, detail):
    """Chyasilin Mandap: the eight-cornered pavilion, open below, with a balcony and carved screens
    above and two roofs."""
    ring8 = shapes['chyasilin']
    cx, cz = sum(p[0] for p in ring8) / 8, sum(p[1] for p in ring8) / 8
    base, r = ground(cx, cz), 4.15
    turn = math.pi / 8 + 0.09
    ring = lambda k, y: [(cx + k * math.cos(turn + i * math.tau / 8), base + y, cz - k * math.sin(turn + i * math.tau / 8)) for i in range(8)]
    faces = []
    for i in range(8):
        a = turn + (i + 0.5) * math.tau / 8
        faces.append(math.atan2(math.cos(a), -math.sin(a)))
    flat = math.cos(math.pi / 8)
    spot_at = lambda k, i: Spot(cx, cz, faces[i], base)

    def drum(mat, r0, y0, r1, y1, colour):
        low, high = ring(r0, y0), ring(r1, y1)
        for i in range(8):
            j = (i + 1) % 8
            b.face(mat, [low[i], low[j], high[j], high[i]], colour)

    drum('oldbrick', r, -0.3, r, 0.85, WHITE)
    drum('paving', r + 0.08, 0.83, r + 0.08, 0.95, EDGE)
    b.face('paving', ring(r + 0.08, 0.95), EDGE)
    if hard is not None:
        low, high = ring(r, -0.3), ring(r, 0.95)
        for i in range(8):
            hard.face('collision', [low[i], low[(i + 1) % 8], high[(i + 1) % 8], high[i]])
        hard.face('collision', high)
    inner, outer = 1.5, 3.1
    for k in (inner, outer):
        for p in ring(k, 0):
            s = Spot(p[0], p[2], 0, base)
            post(b, s, 0, 0.95, 0, 2.75, detail if k == outer else max(1, detail), thick=0.3)
            if hard is not None and k == outer:
                s.box(hard, 'collision', 0, 2, 0, 0.3, 2.2, 0.3)
    drum('wood', outer + 0.25, 3.6, outer + 0.25, 3.9, OAK_DARK)
    b.face('wood', ring(outer + 0.25, 3.62)[::-1], OAK_DARK)
    # The upper room: balcony rail leaning out, screens between posts.
    drum('wood', outer + 0.2, 3.9, outer + 0.62, 4.75, OAK)
    drum('wood', outer + 0.66, 4.7, outer + 0.66, 4.84, OAK_DARK)
    b.face('wood', ring(outer + 0.6, 4.72), OAK_DARK)
    drum('wood', outer, 4.6, outer, 6.4, OAK_DARK)
    edge = 2 * outer * math.sin(math.pi / 8)
    for i in range(8):
        s = spot_at(outer, i)
        for x in (-1, 0, 1):
            arched(b, s, x * edge * 0.31, 4.75, outer * flat + 0.03, edge * 0.26, 1.35, detail)
        if detail == 0:
            for x in range(6):
                s.box(b, 'wood', -edge / 2 + (x + 0.5) * edge / 6, 4.3, outer * flat + 0.44, 0.07, 0.8, 0.07, '#8a5c3e')
        if detail < 2:
            for x in (-0.36, 0, 0.36):
                beam(b, 'wood', s.at(x * edge, 5.35, outer * flat + 0.05), s.at(x * edge, 6.3, outer * flat + 1.0), 0.12, TIMBER)

    def tiled(eave, y, inside_, rise):
        low, high = ring(eave, y), ring(inside_, y + rise)
        for i in range(8):
            j = (i + 1) % 8
            run = math.dist(low[i], low[j])
            b.face('tiles', [low[i], low[j], high[j], high[i]], ROOF, uv=[(0, 0), (run / 2, 0), (run / 2 * 0.75, 1), (run / 2 * 0.25, 1)])
            drop = lambda p, d, k=1.0: (cx + (p[0] - cx) * k, p[1] - d, cz + (p[2] - cz) * k)
            beam(b, 'wood', drop(low[i], 0.07), drop(low[j], 0.07), 0.14, TIMBER)
            if detail < 2:
                b.face('cloth', [drop(low[i], 0.4, 1.01), drop(low[j], 0.4, 1.01), drop(low[j], 0.08, 1.01), drop(low[i], 0.08, 1.01)], RED)
                beam(b, 'tiles', drop(low[i], -0.08), drop(high[i], -0.08), 0.18, '#b59a86')
            if detail == 0:
                for k in range(1, 6):
                    t = k / 6
                    mix = lambda p, q: tuple(p[m] + (q[m] - p[m]) * t + (0.05 if m == 1 else 0) for m in range(3))
                    beam(b, 'tiles', mix(low[i], low[j]), mix(high[i], high[j]), 0.1, ROOF, sides=(1, 2, 3))
        b.face('wood', low[::-1], TIMBER_DARK)

    tiled(outer + 1.55, 6.4, 1.75, 1.6)
    drum('wood', 1.7, 7.8, 1.7, 9.3, OAK_DARK)
    for i in range(8):
        s = spot_at(1.7, i)
        arched(b, s, 0, 8.15, 1.7 * flat + 0.03, 0.6, 0.85, detail)
    tiled(2.75, 9.3, 0.18, 1.75)
    pinnacle(b, (cx, base + 10.95, cz), 0.75)


def arched(b, s, u, y, out, w, h, detail, frame=OAK):
    """A round-headed carved window, light enough to stand fifty-five in a row."""
    r = w / 2
    n = 6 if detail == 0 else 2
    def shape(grow, v):
        q = r + grow
        pts = [s.at(u - q, y - grow, v), s.at(u + q, y - grow, v)]
        return pts + [s.at(u + q * math.cos(k * math.pi / n), y + h - r + q * math.sin(k * math.pi / n), v) for k in range(n + 1)]
    uv = lambda grow: [(0, 0), (1, 0)] + [(0.5 + 0.5 * math.cos(k * math.pi / n), 0.7 + 0.3 * math.sin(k * math.pi / n)) for k in range(n + 1)]
    if detail < 2:
        b.face('wood', shape(0.09, out + 0.03), '#e3ab7d')
    b.face('lattice', shape(0, out + 0.055), '#f4e6da', uv=uv(0))


# ---- the palace ------------------------------------------------------------------------------------

def hipped(b, spot, hw, hd, y, rise, detail, reach=1.3, valance=True, ends=0.75):
    """The long tiled roof of a range, its ridge along the front."""
    ew, ed = hw + reach, hd + reach
    ridge = max(0.2, ew - ed * ends)
    if valance:
        roof(b, spot, ew, ed, y, ridge, 0.12, rise, detail)
    else:
        roof(b, spot, ew, ed, y, ridge, 0.12, rise, 2)
    if detail < 2:
        beam(b, 'tiles', spot.at(-ridge, y + rise + 0.06, 0), spot.at(ridge, y + rise + 0.06, 0), 0.26, '#b59a86')


def dormer(b, spot, y, detail, v=0.0, w=1.5):
    """The little cat's-eye window house on a roof."""
    spot.box(b, 'wood', 0, y + 0.35, v, w, 1.0, 1.2, OAK_DARK, skip=('bottom',))
    if detail < 2:
        lattice(b, spot, 0, y + 0.2, v + 0.62, w * 0.6, 0.5)
    roof(b, Spot(*[spot.at(0, 0, v)[i] for i in (0, 2)], spot.yaw, spot.base), w * 0.75, 0.95, y + 0.85, w * 0.3, 0.1, 0.5, 2)


def range_of(points, depth):
    """The front wall of a range from two corners, as a Spot on the middle of its body, and its width."""
    (ax, az), (cx, cz) = points
    w = math.dist(points[0], points[1])
    yaw = math.atan2(-(cz - az), cx - ax)
    s = Spot((ax + cx) / 2, (az + cz) / 2, yaw, 0)
    x, _, z = s.at(0, 0, -depth / 2)
    return x, z, yaw, w


def body(b, hard, points, depth, height, ground, mat='brick', colour=WHITE):
    x, z, yaw, w = range_of(points, depth)
    s = Spot(x, z, yaw, min(ground(*p) for p in points))
    s.box(b, mat, 0, height / 2 - 0.15, 0, w, height + 0.3, depth, colour, skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, height / 2, 0, w, height, depth)
    return s, w


def tone(b, s, w, out, height, detail):
    """Patches of older and newer brick over a front."""
    if detail:
        return
    m = max(1, int(w / 3.2))
    for i in range(m):
        for f, (y0, y1) in enumerate(((0, 1.0), (1.0, height * 0.55), (height * 0.55, height))):
            shade = '#b9b6b2' if f == 0 else ('#eef2f2', '#dfe4e4', '#fbfaf6', '#d6dcdc')[(i * 3 + f + int(abs(s.x))) % 4]
            panel(b, 'brick', s, -w / 2 + i * w / m, -w / 2 + (i + 1) * w / m, y0, y1, out + 0.012, shade)


def fifty_five(b, hard, shapes, ground, detail, lists):
    """The Palace of Fifty-five Windows: brick below, and along the whole top floor one projecting
    timber gallery of round-headed windows under a deep eave."""
    ring = shapes['palace']
    west, east = ring[-3], ring[-4]  # the front's ends: (6248.7, 1968.3) and (6278.9, 1971.1)
    depth, height = 6.4, 8.9
    s, w = body(b, hard, (tuple(west), tuple(east)), depth, height, ground)
    half, out = w / 2, depth / 2
    tone(b, s, w, out, 5.9, detail)
    # A ledge of dressed stone to sit on along the foot.
    s.box(b, 'stone', 0, 0.28, out + 0.3, w, 0.62, 0.6, STONE_DARK, skip=('back', 'bottom'))
    s.box(b, 'paving', 0, 0.62, out + 0.32, w + 0.1, 0.1, 0.68, EDGE, skip=('back',))
    if hard is not None:
        s.box(hard, 'collision', 0, 0.3, out + 0.3, w, 0.6, 0.6)
    for y in (0.95, 3.1, 5.75):
        cornice(b, Spot(*[s.at(0, 0, out)[i] for i in (0, 2)], s.yaw, s.base), w, y, detail)
    f = Spot(*[s.at(0, 0, out)[i] for i in (0, 2)], s.yaw, s.base)
    # Ground floor: a door in the middle and small framed windows.
    for i in range(9):
        u = -half + (i + 0.5) * w / 9
        if i == 4:
            door(b, f, 0.68, 0.02, 1.3, 1.75, detail)
        else:
            screen(b, f, u, 1.45, 0.6, 0.95, detail, arched=True)
            boards(b, f, u, 1.45, 0.6, 0.95, detail)
    # The middle floor's great windows, alternately wide and narrow, with carved wings.
    for i in range(9):
        u = -half + (i + 0.5) * w / 9
        wide = 1.35 if i % 2 == 0 else 0.8
        window(b, f, u, 3.75, 0, wide, 1.35, detail)
        if detail == 0:
            arc = [f.at(u + (wide * 0.62) * math.cos(k * math.pi / 8), 5.18 + 0.42 * math.sin(k * math.pi / 8), 0.16) for k in range(9)]
            b.face('wood', arc, OAK)
    # The gallery: 45 windows in front and 5 on each end.
    lean, y0, y1 = 0.75, 6.0, 8.55
    for side, q, reach, off, n in ((0, s, half, out, 45), (1, s.turned(1), out, half, 5), (3, s.turned(3), out, half, 5)):
        width = reach * 2 + (lean * 2 if side == 0 else lean)
        low, high = off + 0.35, off + lean
        q.box(b, 'wood', 0, y0 + 0.08, off + 0.3, reach * 2 + 0.5, 0.3, 0.7, OAK_DARK)
        b.face('wood', [q.at(-width / 2, y0 + 0.2, high), q.at(width / 2, y0 + 0.2, high), q.at(width / 2, y1, high), q.at(-width / 2, y1, high)], OAK_DARK)
        q.box(b, 'wood', 0, y0 + 0.45, high + 0.04, width, 0.5, 0.12, OAK)
        if detail == 0:
            b.face('lattice', [q.at(-width / 2, y0 + 0.28, high + 0.11), q.at(width / 2, y0 + 0.28, high + 0.11), q.at(width / 2, y0 + 0.62, high + 0.11), q.at(-width / 2, y0 + 0.62, high + 0.11)], '#b99c88', uv=[(0, 0.3), (width * 2, 0.3), (width * 2, 0.7), (0, 0.7)])
        for rail, thick in ((y0 + 0.8, 0.12), (y1 - 0.42, 0.14)):
            q.box(b, 'wood', 0, rail, high + 0.07, width + 0.1, thick, 0.18, '#b98660')
        step = width / n
        for i in range(n):
            u = -width / 2 + (i + 0.5) * step
            arched(b, q, u, y0 + 0.92, high, step * 0.62, 1.12, detail if side == 0 or detail else 1)
        if detail < 2:
            for i in range(n + 1):
                u = -width / 2 + i * step
                q.box(b, 'wood', u, y0 + 1.45, high + 0.06, 0.09, 1.25, 0.12, '#a06f4c', skip=('back', 'top', 'bottom'))
                if detail == 0 and i % 3 == 0:
                    beam(b, 'wood', q.at(u, y0 - 0.65, off + 0.05), q.at(u, y0 + 0.0, high - 0.1), 0.15, OAK)
                if detail == 0 and i % 2 == 0:
                    beam(b, 'wood', q.at(u, y1 - 0.75, high + 0.1), q.at(u, height + 0.05, high + 0.85), 0.1, TIMBER)
    hipped(b, s, half + lean, out + lean, height, 2.9, detail, reach=1.15)
    # The two ranges that run back from its ends.
    for (x0, z0, x1, z1), h in (((6249.4, 1952.3, 6257.2, 1961.9), 7.6), ((6273.2, 1958.4, 6279.8, 1964.6), 7.6)):
        t = Spot((x0 + x1) / 2, (z0 + z1) / 2, s.yaw, s.base)
        plain(b, hard, t, (x1 - x0) - 0.4, (z1 - z0) - 0.2, h, detail)


def plain(b, hard, s, w, d, height, detail, storeys=2):
    """A back range: brick, spaced windows, tiled roof."""
    s.box(b, 'brick', 0, height / 2, 0, w, height + 0.3, d, WHITE, skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, height / 2, 0, w, height, d)
    for side, q, half, out in sides(s, w / 2, d / 2):
        for f in range(storeys):
            y = f * height / storeys
            q.box(b, 'wood', 0, y + 0.12, out + 0.05, half * 2 + 0.1, 0.18, 0.12, TIMBER_DARK)
            n = max(1, int(half * 2 / 2.6))
            for i in range(n):
                window(b, q, -half + (i + 0.5) * 2 * half / n, y + 1.1, out, 0.8, 1.2, min(2, detail + 1))
    if w >= d:
        hipped(b, s, w / 2, d / 2, height, min(2.6, d * 0.3), min(2, detail + 1), 1.0)
    else:
        hipped(b, s.turned(1), d / 2, w / 2, height, min(2.6, w * 0.3), min(2, detail + 1), 1.0)


def golden_gate(b, hard, shapes, ground, detail):
    """Sun Dhoka (1754): a gilt copper doorway under Taleju's torana, set in red brick, with its own gilt
    roof. It stands in the gap between the white hall and the fifty-five windows."""
    ring = shapes['palace']
    a, c = ring[0], ring[-3]
    depth = 1.9
    x, z, yaw, w = range_of((tuple(a), tuple(c)), depth)
    s = Spot(x, z, yaw, ground(x, z))
    out, dw, dh = depth / 2, 1.5, 2.75
    side = (w - dw) / 2
    for u in (-1, 1):
        s.box(b, 'paint', u * (dw / 2 + side / 2), 2.6, 0, side, 5.4, depth, '#8e2a1c', skip=('bottom', 'top'))
        if hard is not None:
            s.box(hard, 'collision', u * (dw / 2 + side / 2), 2.6, 0, side, 5.2, depth)
        s.box(b, 'stone', u * (dw / 2 + side / 2), 0.3, 0.1, side, 0.75, depth + 0.2, '#b09a84', skip=('bottom',))
    s.box(b, 'paint', 0, dh + 1.27, 0, dw, 2.55, depth, '#8e2a1c', skip=('top',))
    # The doorway: three gilt frames, one within another, and shrines of attendants beside them.
    gold, deep = GILT, '#b98a2c'
    for k, (g, v) in enumerate(((0.0, 0.18), (0.2, 0.13), (0.4, 0.07))):
        colour = gold if k % 2 == 0 else deep
        for u in (-1, 1):
            s.box(b, 'gilt', u * (dw / 2 + g + 0.1), (dh + g) / 2, out + v, 0.2, dh + g, 0.2, colour)
        s.box(b, 'gilt', 0, dh + g + 0.1, out + v, dw + g * 2 + 0.4, 0.2, 0.2, colour)
    n = 14 if detail == 0 else 8
    r = 1.45
    for k, (size, colour) in enumerate(((1.0, deep), (0.86, gold), (0.62, '#7a5a1c'))):
        pts = [s.at(r * size * math.cos(i * math.pi / n), dh + 0.55 + r * size * (0.98 * math.sin(i * math.pi / n) + 0.22 * max(0, math.sin(i * math.pi / n)) ** 8), out + 0.16 + k * 0.05) for i in range(n + 1)]
        b.face('gilt', pts, colour)
    if detail < 2:
        ball(b, 'gilt', s.at(0, dh + 1.2, out + 0.3), (0.2, 0.34, 0.12), gold, yaw, detail)  # Taleju
        ball(b, 'gilt', s.at(0, dh + 1.62, out + 0.3), (0.12, 0.14, 0.1), gold, yaw, detail)
        ball(b, 'gilt', s.at(0, dh + 2.0, out + 0.27), (0.3, 0.2, 0.1), gold, yaw, detail)  # Garuda over her
        for i in range(1, 8):  # flames round the edge
            a_ = i * math.pi / 8
            ball(b, 'gilt', s.at(r * 0.94 * math.cos(a_), dh + 0.55 + r * 0.98 * math.sin(a_), out + 0.24), (0.11, 0.13, 0.07), gold, yaw, max(1, detail))
        for u in (-1, 1):
            for j in range(6):
                ball(b, 'gilt', s.at(u * (dw / 2 + 0.1), 0.45 + j * 0.42, out + 0.31), (0.09, 0.15, 0.06), deep, yaw, max(1, detail))
            s.box(b, 'stone', u * (w / 2 - 0.55), 0.95, out + 0.18, 0.6, 0.5, 0.36, '#a08a72')
            wrestler(b, s, u * (w / 2 - 0.55), 1.2, out + 0.2, 0.4, detail, '#a08a72', club=u)
            pts = [s.at(u * (w / 2 - 0.55) + 0.28 * math.cos(i * math.pi / 8), 2.65 + 0.4 * math.sin(i * math.pi / 8), out + 0.05) for i in range(9)]
            b.face('gilt', [s.at(u * (w / 2 - 0.55) - 0.28, 2.1, out + 0.05), s.at(u * (w / 2 - 0.55) + 0.28, 2.1, out + 0.05)] + pts, deep)
    # The gilt roof, its ridge carrying a row of finials between little elephants.
    y = 5.35
    for v in (-1, 1):
        q = [s.at(-v * (w / 2 + 0.15), y, v * (out + 0.75)), s.at(v * (w / 2 + 0.15), y, v * (out + 0.75)), s.at(v * (w / 2 - 0.35), y + 1.05, v * 0.12), s.at(-v * (w / 2 - 0.35), y + 1.05, v * 0.12)]
        b.face('gilt', q, '#d9a63a')
        b.face('gilt', q[::-1], deep)
        s.box(b, 'gilt', 0, y - 0.05, v * (out + 0.75), w + 0.35, 0.16, 0.1, gold)
        if detail == 0:
            for i in range(1, 9):
                u = -w / 2 + i * w / 9
                beam(b, 'gilt', s.at(u, y + 0.04, v * (out + 0.75)), s.at(u * 0.92, y + 1.09, v * 0.12), 0.07, gold)
    for u in (-1, 1):
        b.face('gilt', [s.at(u * (w / 2 + 0.15), y, u * (out + 0.75)), s.at(u * (w / 2 + 0.15), y, -u * (out + 0.75)), s.at(u * (w / 2 - 0.35), y + 1.05, 0)], deep)
    s.box(b, 'gilt', 0, y + 1.1, 0, w - 0.7, 0.16, 0.3, gold)
    for u, k in ((-1.0, 0.5), (-0.5, 0.42), (0, 0.8), (0.5, 0.42), (1.0, 0.5)):
        finial(b, s.at(u, y + 1.15, 0), k, sides=8 if detail == 0 else 5)
    if detail < 2:
        for u in (-1, 1):
            t = s.turned(u)
            elephant(b, Spot(*[s.at(u * (w / 2 - 0.75), 0, 0)[i] for i in (0, 2)], t.yaw, s.base), 0, y + 1.15, 0, 0.36, detail, GILT, 'gilt')
            for k in (0.25, 1.35):  # the pennants over the roof
                limb(b, 'gilt', s.at(u * k, y + 1.1, 0), s.at(u * (k + 0.25), y + 2.7, 0), 0.03, 0.02, deep, 4)
                q = [s.at(u * (k + 0.25), y + 2.7, 0), s.at(u * (k + 0.75), y + 2.55, 0), s.at(u * (k + 0.2), y + 2.25, 0)]
                b.face('gilt', q, gold)
                b.face('gilt', q[::-1], gold)


def lal_baithak(b, hard, shapes, ground, detail):
    """The white hall between the museum and the Golden Gate: a dark pillared ground floor, and tall
    windows with dark red shutters over it."""
    ring = shapes['palace']
    a, c = ring[1], ring[0]
    t = 22.6 / math.dist(a, c)
    start = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
    depth, height = 9.0, 8.3
    white, trim, maroon = '#f4f1e9', '#dcd8cd', '#6e2119'
    s, w = body(b, hard, (start, tuple(c)), depth, height, ground, 'render', white)
    half = w / 2
    f = Spot(*[s.at(0, 0, depth / 2)[i] for i in (0, 2)], s.yaw, s.base)
    s.box(b, 'stone', 0, 0.2, depth / 2 + 0.2, w, 0.5, 0.4, STONE_DARK, skip=('back', 'bottom'))
    for y, deep, tall in ((3.75, 0.22, 0.22), (4.05, 0.14, 0.16), (8.05, 0.3, 0.3)):
        f.box(b, 'render', 0, y, deep / 2, w, tall, deep, trim)
    # Ground floor: a long opening between dark pillars, and small windows towards the ends.
    f.box(b, 'dark', 0, 1.95, 0.02, w * 0.56, 2.9, 0.04, SHADOW, skip=('back',))
    arcade(b, f, -w * 0.28, w * 0.28, 0.4, 0.16, 2.75, 7, detail, colour='#3a251a', thick=0.24)
    for u in (-0.41, -0.33, 0.33, 0.41):
        window(b, f, u * w, 1.3, 0, 0.75, 1.15, max(1, detail))
    # The upper floor's shutters, in pairs.
    n = 7
    for i in range(n):
        u = -half + (i + 0.5) * w / n
        f.box(b, 'render', u, 6.02, 0.05, 1.75, 2.95, 0.1, trim, skip=('back',))
        for side in (-1, 1):
            f.box(b, 'paint', u + side * 0.36, 5.95, 0.11, 0.68, 2.5, 0.08, maroon, skip=('back',))
            if detail == 0:
                for k in range(3):
                    f.box(b, 'paint', u + side * 0.36, 5.17 + k * 0.78, 0.16, 0.48, 0.62, 0.03, '#59180f', skip=('back',))
        if detail < 2:
            f.box(b, 'render', u, 7.38, 0.12, 1.95, 0.16, 0.24, white)
    hipped(b, s, half - 0.55, depth / 2, height, 2.7, detail, reach=1.1, valance=False)
    dormer(b, s, height + 1.75, detail, 1.7)


def museum(b, hard, shapes, ground, detail, lists):
    """The palace's west range, now the National Art Museum: three plain floors of brick, small dark
    windows, and the old palace door between lions, Hanuman and Narsingha at its east end."""
    ring = shapes['palace']
    a, c = ring[1], ring[0]
    t = 22.4 / math.dist(a, c)
    end = (a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t)
    depth, height = 8.0, 9.0
    s, w = body(b, hard, (tuple(a), end), depth, height, ground)
    half = w / 2
    tone(b, s, w, depth / 2, height, detail)
    f = Spot(*[s.at(0, 0, depth / 2)[i] for i in (0, 2)], s.yaw, s.base)
    s.box(b, 'stone', 0, 0.2, depth / 2 + 0.2, w, 0.5, 0.4, STONE_DARK, skip=('back', 'bottom'))
    for y in (3.05, 6.05):
        cornice(b, f, w, y, detail)
    for i in range(8):
        u = -half + (i + 0.5) * w / 8
        if i != 7:
            screen(b, f, u, 1.35, 0.7, 0.8, detail)
            boards(b, f, u, 1.35, 0.7, 0.8, detail)
        for y, wide, tall in ((4.0, 0.95, 1.15), (6.85, 0.8, 1.0)):
            screen(b, f, u, y, wide, tall, detail)
            boards(b, f, u, y, wide, tall, detail)
    # The door in its white arch.
    u = half - w / 16
    f.box(b, 'render', u, 1.65, 0.12, 2.5, 3.1, 0.24, '#e9e4d8', skip=('back',))
    d = Spot(*[f.at(u, 0, 0)[i] for i in (0, 2)], f.yaw, f.base)
    door(b, d, 0.45, 0.24, 1.2, 2.0, detail)
    for side in (-1, 1):
        if detail == 0:
            block(b, d, side * 1.95, 0, 1.0, 1.1, 0.55, 1.5)
            lion(b, d, side * 1.95, 0.55, 1.0, 1.35)
        block(b, d, side * 3.1, 0, 0.75, 0.95, 0.75, 0.9)
        wrestler(b, d, side * 3.1, 0.75, 0.75, 0.78, detail, '#8d6a5a' if side < 0 else STONE, snout=True, club=side)
        if hard is not None:
            d.box(hard, 'collision', side * 1.95, 0.9, 1.0, 1.1, 1.8, 1.5)
            d.box(hard, 'collision', side * 3.1, 0.9, 0.75, 0.95, 1.8, 0.9)
    struts(b, s, half, depth / 2, height, 1.2, max(detail, 1))
    hipped(b, s, half, depth / 2, height, 2.6, detail, reach=1.2)
    dormer(b, s, height + 1.6, detail, 1.5)
    # The range that runs back at its west end.
    plain(b, hard, Spot(6205.0, 1953.1, s.yaw, s.base), 10.0, 5.0, 8.4, detail)
    plain(b, hard, Spot(6230.5, 1955.2, s.yaw, s.base), 17.0, 4.4, 8.0, detail)


def moved(ring, by):
    """An outline with each wall moved out by so many metres, corners kept square."""
    turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))
    sign = 1 if turn > 0 else -1
    lines = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        n = math.dist(p, q)
        d = ((q[0] - p[0]) / n, (q[1] - p[1]) / n)
        o = (d[1] * sign * by, -d[0] * sign * by)
        lines.append(((p[0] + o[0], p[1] + o[1]), d))
    out = []
    for k in range(len(ring)):
        (p, d), (q, e) = lines[k - 1], lines[k]
        cross = d[0] * e[1] - d[1] * e[0]
        if abs(cross) < 0.05:
            out.append(q)
            continue
        t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / cross
        out.append((p[0] + d[0] * t, p[1] + d[1] * t))
    return out


def court(b, hard, rings, ground, height, detail, storeys=3, slope=2.0, valance=False):
    """Ranges round open courts: the outer outline first, then each court. Tiled slopes fall outwards and
    into the courts from a ridge walk between them."""
    base = min(ground(x, z) for x, z in rings[0])
    level = []
    for k, ring in enumerate(rings):
        ring = [tuple(p) for i, p in enumerate(ring) if math.dist(p, ring[i - 1]) > 0.4]
        hole = k > 0
        for s, length in edges_of(ring, ground):
            if hole:
                s = Spot(s.x, s.z, s.yaw + math.pi, base)
            else:
                s = Spot(s.x, s.z, s.yaw, base)
            half = length / 2
            b.face('brick', [s.at(-half, -0.4, 0), s.at(half, -0.4, 0), s.at(half, height, 0), s.at(-half, height, 0)], ('#eef2f2', '#dfe4e4', '#fbfaf6')[int(abs(s.x * 3)) % 3], uv=[(0, 0), (half, 0), (half, height / 2), (0, height / 2)])
            if hard is not None:
                q = [s.at(-half, -0.4, 0), s.at(half, -0.4, 0), s.at(half, 5, 0), s.at(-half, 5, 0)]
                hard.face('collision', q)
            n = int(length / 2.7)
            for f in range(storeys):
                y = f * height / storeys
                if f:
                    s.box(b, 'wood', 0, y + 0.1, 0.06, length, 0.18, 0.13, TIMBER_DARK, skip=('back',))
                for i in range(n):
                    window(b, s, -half + (i + 0.5) * length / n, y + 1.0, 0, 0.85, 1.2, min(2, detail + 1))
        out = -1 if hole else 1
        eave, ridge = moved(ring, 1.0 * out), moved(ring, -slope * out)
        turn = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) > 0
        count = len(ring)
        for i in range(count):
            j = (i + 1) % count
            p, q, r, t = eave[i], eave[j], ridge[j], ridge[i]
            if turn != hole:  # seen from outside, corners run the other way
                p, q, r, t = q, p, t, r
            run, w2 = math.dist(p, q), math.dist(p, t)
            b.face('tiles', [(p[0], base + height, p[1]), (q[0], base + height, q[1]), (r[0], base + height + 1.7, r[1]), (t[0], base + height + 1.7, t[1])], ROOF, uv=[(0, 0), (run / 2, 0), (run / 2, w2 / 2), (0, w2 / 2)])
            b.face('wood', [(t[0], base + height - 0.02, t[1]), (r[0], base + height - 0.02, r[1]), (q[0], base + height - 0.02, q[1]), (p[0], base + height - 0.02, p[1])], TIMBER_DARK)
            beam(b, 'wood', (p[0], base + height - 0.07, p[1]), (q[0], base + height - 0.07, q[1]), 0.14, TIMBER)
            if valance and detail < 2:
                b.face('cloth', [(p[0], base + height - 0.4, p[1]), (q[0], base + height - 0.4, q[1]), (q[0], base + height - 0.1, q[1]), (p[0], base + height - 0.1, p[1])], RED)
        level.append(ridge)
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    flat = [p for ring in level for p in ring]
    for tri in tessellate_polygon([[Vector((x, z, 0)) for x, z in ring] for ring in level]):
        p = [flat[i] for i in tri]
        if (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) < 0:
            p = p[::-1]
        b.face('tiles', [(x, base + height + 1.7, z) for x, z in p], '#b59a86', uv=[(x / 2, z / 2) for x, z in p])
    return base


# ---- the rest of the square --------------------------------------------------------------------------

def kings_column(b, hard, ground, detail):
    """King Bhupatindra Malla kneeling with folded hands before the Golden Gate, on a lotus on his stone
    pillar, under a gilt umbrella."""
    s = Spot(COLUMN[0], COLUMN[1], NORTH + 0.09, ground(*COLUMN))
    pale = '#f3e8d2'
    s.box(b, 'stone', 0, 0.12, 0, 3.0, 0.5, 3.0, pale, skip=('bottom',))
    s.box(b, 'stone', 0, 0.55, 0, 2.1, 0.4, 2.1, pale, skip=('bottom',))
    s.box(b, 'stone', 0, 0.92, 0, 1.4, 0.36, 1.4, pale)
    s.box(b, 'stone', 0, 3.7, 0, 0.86, 5.4, 0.86, pale, skip=('bottom',))
    if detail < 2:
        s.box(b, 'stone', 0, 1.35, 0, 1.05, 0.5, 1.05, pale)
        s.box(b, 'stone', 0, 6.3, 0, 1.0, 0.16, 1.0, pale)
    n = (16, 10, 6)[detail]
    lathe(b, 'stone', s.at(0, 6.35, 0), [(0.5, 0), (0.6, 0.12), (0.45, 0.22), (0.86, 0.5), (0.98, 0.72), (0.7, 0.86)], n, pale)
    if detail == 0:  # the petals under the bowl
        for k in range(12):
            a = k * math.tau / 12
            ball(b, 'stone', s.at(0.84 * math.cos(a), 6.95, 0.84 * math.sin(a)), (0.2, 0.17, 0.2), '#d9b97a', 0, 1)
    lathe(b, 'stone', s.at(0, 7.1, 0), [(0.7, 0), (1.12, 0.3), (1.2, 0.62), (1.0, 0.95), (0.82, 1.02)], n, pale)
    s.box(b, 'gilt', 0, 8.18, 0, 1.5, 0.16, 1.5, '#b98a3c')
    s.box(b, 'gilt', 0, 8.34, 0, 1.15, 0.2, 1.15, '#caa04a')
    if detail == 0:
        for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            beast(b, s, a * 0.58, 8.2, c * 0.58, 0.2, 1, colour='#b98a3c')
    # The king.
    gold = '#d2a141'
    ball(b, 'gilt', s.at(0, 8.75, -0.02), (0.36, 0.3, 0.36), gold, s.yaw, detail)
    ball(b, 'gilt', s.at(0, 9.12, -0.05), (0.26, 0.36, 0.2), gold, s.yaw, detail)
    ball(b, 'gilt', s.at(0, 9.6, 0), (0.15, 0.18, 0.16), gold, s.yaw, detail)
    if detail < 2:
        lathe(b, 'gilt', s.at(0, 9.68, -0.02), [(0.17, 0), (0.19, 0.06), (0.1, 0.16), (0.02, 0.3)], 8, GILT)
        for a in (-1, 1):
            limb(b, 'gilt', s.at(a * 0.18, 8.62, 0.1), s.at(a * 0.24, 8.56, 0.48), 0.14, 0.11, gold)
            limb(b, 'gilt', s.at(a * 0.25, 9.32, 0), s.at(a * 0.27, 9.0, 0.16), 0.08, 0.07, gold)
            limb(b, 'gilt', s.at(a * 0.27, 9.0, 0.16), s.at(a * 0.03, 9.2, 0.34), 0.07, 0.05, gold)
    limb(b, 'gilt', s.at(0.34, 8.4, -0.42), s.at(0.34, 10.45, -0.42), 0.035, 0.03, gold)
    lathe(b, 'gilt', s.at(0.34, 10.3, -0.42), [(0.42, 0), (0.4, 0.06), (0.22, 0.26), (0.28, 0.32), (0.1, 0.55), (0.02, 0.8)], 10 if detail == 0 else 6, gold)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.35, 0, 3.0, 1.0, 3.0)
        s.box(hard, 'collision', 0, 2.5, 0, 1.0, 5, 1.0)


def taleju_bell(b, hard, ground, detail):
    """The big Taleju bell (1737) between two stone pillars, on a high platform with a row of open bays
    along its north side."""
    s = Spot(BELL[0], BELL[1], NORTH + 0.09, ground(*BELL))
    w, d, h = 6.8, 3.4, 2.7
    s.box(b, 'stone', 0, h / 2 - 0.15, -0.35, w, h + 0.1, d - 0.7, STONE_DARK, skip=('bottom', 'top'))
    s.box(b, 'stone', 0, h, 0, w + 0.3, 0.26, d + 0.3, STONE)
    s.box(b, 'stone', 0, 0.06, 0, w + 0.3, 0.4, d + 0.3, STONE_DARK, skip=('bottom',))
    front = d / 2 - 0.02
    for i in range(6):
        s.box(b, 'stone', -w / 2 + 0.2 + i * (w - 0.4) / 5, h / 2 + 0.05, front - 0.2, 0.36, h - 0.2, 0.36, STONE, skip=('top', 'bottom'))
    if detail < 2:
        for i in range(5):
            u = -w / 2 + 0.2 + (i + 0.5) * (w - 0.4) / 5
            panel(b, 'oldbrick', Spot(*[s.at(0, 0, front - 0.62)[k] for k in (0, 2)], s.yaw, s.base), u - 0.5, u + 0.5, 0.25, h - 0.2, 0.0, '#8d8a86')
    if hard is not None:
        s.box(hard, 'collision', 0, h / 2, 0, w, h, d)
    for u in (-1, 1):
        s.box(b, 'stone', u * 1.3, h + 1.95, 0, 0.72, 3.7, 0.72, STONE_DARK, skip=('bottom',))
        s.box(b, 'stone', u * 1.3, h + 0.35, 0, 1.0, 0.5, 1.0, STONE_DARK)
        s.box(b, 'stone', u * 1.3, h + 3.6, 0, 0.95, 0.2, 0.95, STONE_DARK)
    s.box(b, 'wood', 0, h + 3.35, 0, 2.2, 0.26, 0.3, OAK_DARK)
    lathe(b, 'metal', s.at(0, h + 1.35, 0), [(0.82, 0), (0.72, 0.16), (0.6, 0.45), (0.54, 1.1), (0.34, 1.5), (0.12, 1.62), (0.09, 1.95)], (16, 10, 6)[detail], '#6b5a35')
    y = h + 3.95
    struts(b, s, 1.55, 0.5, y, 0.7, max(1, detail))
    roof(b, s, 2.45, 1.35, y, 0.95, 0.45, 0.7, detail)
    s.box(b, 'wood', 0, y + 0.95, 0, 1.8, 0.6, 0.8, OAK_DARK)
    roof(b, s, 1.35, 0.8, y + 1.2, 0.15, 0.1, 0.65, detail)
    finial(b, s.at(0, y + 1.8, 0), 0.62)


def bath(b, hard, shapes, ground, detail):
    """The sunken bath east of Vatsala, drawn as its raised brick wall round a dark basin."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['bath']], EAST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    for side, q, half, out in sides(s, w / 2, d / 2):
        q.box(b, 'oldbrick', 0, 0.3, out - 0.2, half * 2, 0.7, 0.4, '#d9d4cc', skip=('bottom',))
        q.box(b, 'stone', 0, 0.7, out - 0.2, half * 2 + 0.1, 0.12, 0.5, STONE_DARK)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.35, 0, w, 0.75, d)
    b.face('oldbrick', [s.at(-w / 2, 0.12, d / 2), s.at(w / 2, 0.12, d / 2), s.at(w / 2, 0.12, -d / 2), s.at(-w / 2, 0.12, -d / 2)], '#77716a')
    x, y, z = s.at(-w / 2 + 1.0, 0.12, 0)
    lathe(b, 'stone', (x, y, z), [(0.55, 0), (0.5, 0.25), (0.62, 0.35), (0.6, 0.7), (0.32, 0.95), (0.4, 1.05), (0.16, 1.3), (0.02, 1.7)], (12, 8, 5)[detail], STONE_DARK)
    limb(b, 'gilt', s.at(w / 2 - 0.4, 0.55, 0), s.at(w / 2 - 1.15, 0.72, 0), 0.12, 0.08, '#b98a3c')


def sattal(b, hard, ends, depth, ground, detail, upper=False, shops=False):
    """A rest house: a raised floor, a row of carved pillars open to the square, a brick wall behind and a
    long tiled roof."""
    x, z, yaw, w = range_of(ends, depth)
    s = Spot(x, z, yaw, min(ground(*p) for p in ends))
    half, out = w / 2, depth / 2
    s.box(b, 'oldbrick', 0, 0.12, 0, w, 0.85, depth, '#e4dcd4', skip=('bottom', 'top'))
    s.box(b, 'paving', 0, 0.58, 0, w + 0.1, 0.12, depth + 0.14, EDGE, skip=('bottom',))
    s.box(b, 'brick', 0, 2.0, -out + 0.2, w, 3.0, 0.4, WHITE, skip=('bottom', 'top'))
    for side in (-1, 1):
        s.box(b, 'brick', side * (half - 0.2), 2.0, -0.1, 0.4, 3.0, depth - 0.3, WHITE, skip=('bottom', 'top'))
    n = max(2, round(w / 2.35))
    arcade(b, s, -half + 0.25, half - 0.25, 0.64, out - 0.25, 2.45, n, detail, thick=0.3)
    if hard is not None:
        s.box(hard, 'collision', 0, 0.3, 0, w, 0.64, depth)
        s.box(hard, 'collision', 0, 2, -out + 0.2, w, 3.4, 0.4)
        for i in range(n + 1):
            s.box(hard, 'collision', -half + 0.25 + i * (w - 0.5) / n, 1.7, out - 0.25, 0.3, 2.2, 0.3)
    y = 3.4
    if upper:
        s.box(b, 'brick', 0, y + 1.1, 0, w, 2.3, depth, WHITE, skip=('bottom', 'top'))
        for side, q, a, o in sides(s, half, out):
            if side % 2 == 0:
                q.box(b, 'wood', 0, y + 0.1, o + 0.06, a * 2, 0.24, 0.14, OAK_DARK)
                m = max(1, int(a * 2 / 2.35))
                for i in range(m):
                    window(b, q, -a + (i + 0.5) * 2 * a / m, y + 0.7, o, 0.85, 1.05, detail if side == 0 else max(1, detail))
        y += 2.25
    b.face('wood', [s.at(-half, 3.3, -out), s.at(half, 3.3, -out), s.at(half, 3.3, out), s.at(-half, 3.3, out)], OAK_DARK)
    struts(b, s, half, out, y, 0.9, max(1, detail))
    hipped(b, s, half, out, y, 1.5 + depth * 0.12, detail, reach=0.95)
    if shops and detail < 2:
        for i in range(n):  # what the shops under the arcade hang out
            u = -half + 0.25 + (i + 0.5) * (w - 0.5) / n
            if chance(i, 3, w) < 0.75:
                wares(b, Spot(*[s.at(u, 0, out - 0.62)[k] for k in (0, 2)], s.yaw, s.base), 0.64, 1.45, detail, i)
    return s, w


PAINTS = ['#b3202a', '#1f5fa8', '#d9a227', '#2f7d4a', '#e0d8c6', '#7a2f7f', '#c8552b', '#20242c']


def wares(b, s, y, w, detail, seed=0):
    """A souvenir rack as beside the real shops: painted masks, thangkas and scarves on a frame."""
    h = 1.9
    for u in (-w / 2, w / 2):
        s.box(b, 'wood', u, y + h / 2, 0, 0.06, h, 0.06, OAK_DARK)
    for v in (0.06, h):
        s.box(b, 'wood', 0, y + v, 0, w, 0.06, 0.06, OAK_DARK)
    kind = seed % 3
    if kind == 2:  # scarves
        n = 7
        for i in range(n):
            u = -w / 2 + (i + 0.5) * w / n
            b.face('cloth', [s.at(u - w / n * 0.46, y + 0.45 + 0.25 * chance(seed, i), 0.05), s.at(u + w / n * 0.46, y + 0.4 + 0.25 * chance(i, seed), 0.05), s.at(u + w / n * 0.42, y + h, 0.02), s.at(u - w / n * 0.42, y + h, 0.02)], ('#c2307a', '#d9812b', '#2f6fae', '#8e2430', '#d8c23a', '#3c8d76', '#7d3f98')[(i + seed) % 7])
        return
    if kind == 1:  # thangkas: a brocade border, a field and the figure in it
        for i in range(2):
            for j in range(2):
                u, v = (i - 0.5) * w * 0.48, y + 0.55 + j * 0.92
                for k, (a, c, colour) in enumerate(((0.3, 0.42, PAINTS[(i + j * 2 + seed) % 3]), (0.22, 0.33, '#d9a227'), (0.19, 0.3, PAINTS[(i * 3 + j + seed) % 8]))):
                    panel(b, 'paint', s, u - a, u + a, v - c, v + c, 0.05 + k * 0.008, colour)
                disc = lambda du, dv, r, out, colour, m=8: b.face('paint', [s.at(u + du + r * math.cos(t * math.tau / m), v + dv + r * math.sin(t * math.tau / m), out) for t in range(m)], colour)
                disc(0, 0.06, 0.14, 0.078, '#2f7d4a' if i else '#e9c46a')
                if detail == 0:  # the figure on its lotus, and small ones in rows about it
                    b.face('paint', [s.at(u - 0.11, v - 0.08, 0.086), s.at(u + 0.11, v - 0.08, 0.086), s.at(u + 0.045, v + 0.07, 0.086), s.at(u - 0.045, v + 0.07, 0.086)], PAINTS[(i + j) % 3])
                    disc(0, 0.115, 0.04, 0.088, '#e8c9a0', 6)
                    for a in range(5):
                        disc(-0.14 + a * 0.07, 0.25, 0.024, 0.08, PAINTS[(a + i) % 6], 5)
                        disc(-0.14 + a * 0.07, -0.19, 0.03, 0.08, PAINTS[(a + j + 2) % 6], 5)
        return
    for i in range(4):  # masks
        for j in range(4):
            u, v = -w / 2 + (i + 0.5) * w / 4, y + 0.32 + j * 0.45
            colour = PAINTS[(i * 3 + j * 5 + seed) % 7]
            b.face('paint', [s.at(u + 0.15 * math.cos(t * math.tau / 8), v + 0.19 * math.sin(t * math.tau / 8), 0.09) for t in range(8)], colour)
            if detail == 0:
                for a in (-1, 1):
                    b.face('paint', [s.at(u + a * 0.055 + 0.032 * math.cos(t * math.tau / 5), v + 0.04 + 0.032 * math.sin(t * math.tau / 5), 0.098) for t in range(5)], '#f2ead6')
                panel(b, 'paint', s, u - 0.07, u + 0.07, v - 0.1, v - 0.065, 0.098, '#f2ead6')
                b.face('gilt', [s.at(u - 0.14, v + 0.13, 0.097), s.at(u + 0.14, v + 0.13, 0.097), s.at(u, v + 0.26, 0.097)], GILT)


def awning(b, s, u, y, v, w, deep, colour='#4d86d8'):
    """A blue plastic sheet on two poles."""
    q = [s.at(u - w / 2, y, v + deep), s.at(u + w / 2, y, v + deep), s.at(u + w / 2, y + 0.55, v), s.at(u - w / 2, y + 0.55, v)]
    b.face('cloth', q, colour)
    for a in (-1, 1):
        s.box(b, 'wood', u + a * (w / 2 - 0.05), y / 2, v + deep - 0.05, 0.06, y, 0.06, OAK_DARK)


def white_gate(b, hard, ground, detail):
    """The gate on the west road: pinkish brick and stone, an arch between piers, three finials."""
    s = Spot(GATE[0], GATE[1], math.atan2(-0.979, -0.204), ground(*GATE))
    body_, trim = '#e8cdbd', '#efe6d8'
    half, pier, deep = 3.15, 1.35, 1.7
    for side in (-1, 1):
        u = side * (half + pier / 2)
        s.box(b, 'render', u, 2.3, 0, pier, 5.0, deep, body_, skip=('bottom', 'top'))
        s.box(b, 'stone', u, 0.35, 0, pier + 0.25, 1.1, deep + 0.25, '#f0cdb8', skip=('bottom',))
        s.box(b, 'render', u, 3.3, 0, pier + 0.2, 0.2, deep + 0.2, trim)
        if hard is not None:
            s.box(hard, 'collision', u, 2.4, 0, pier, 5, deep)
    n = (14, 8, 5)[detail]
    r, spring, top = half, 3.3, 7.35
    for k in range(n):
        a0, a1 = k * math.pi / n, (k + 1) * math.pi / n
        p = lambda a: (r * math.cos(a), spring + r * 0.95 * math.sin(a))
        (u0, y0), (u1, y1) = p(a0), p(a1)
        for v in (-1, 1):
            q = [s.at(u1, y1, v * deep / 2), s.at(u0, y0, v * deep / 2), s.at(u0, 6.85, v * deep / 2), s.at(u1, 6.85, v * deep / 2)]
            b.face('render', q if v > 0 else q[::-1], body_)
            m0, m1 = p(a0), p(a1)
            g = 1.1
            ring = [s.at(m1[0], m1[1], v * (deep / 2 + 0.05)), s.at(m0[0], m0[1], v * (deep / 2 + 0.05)), s.at(m0[0] * g, spring + (m0[1] - spring) * g, v * (deep / 2 + 0.05)), s.at(m1[0] * g, spring + (m1[1] - spring) * g, v * (deep / 2 + 0.05))]
            b.face('render', ring if v > 0 else ring[::-1], trim)
        b.face('render', [s.at(u0, y0, deep / 2), s.at(u1, y1, deep / 2), s.at(u1, y1, -deep / 2), s.at(u0, y0, -deep / 2)], '#d9bfae')
    for side in (-1, 1):
        s.box(b, 'render', side * (half + pier / 2), 5.8, 0, pier, 2.1, deep, body_, skip=('bottom',))
    s.box(b, 'render', 0, 6.95, 0, half * 2 + pier * 2 + 0.4, 0.26, deep + 0.4, trim)
    # The curved crown over the arch.
    pts = [(half * 1.02 * math.cos(k * math.pi / 8), 7.05 + 1.0 * math.sin(k * math.pi / 8)) for k in range(9)]
    for v in (-1, 1):
        q = [s.at(u, y, v * 0.55) for u, y in pts]
        b.face('render', q if v > 0 else q[::-1], body_)
    for (u0, y0), (u1, y1) in zip(pts, pts[1:]):
        b.face('render', [s.at(u0, y0, 0.6), s.at(u0, y0, -0.6), s.at(u1, y1, -0.6), s.at(u1, y1, 0.6)], trim)
    lathe(b, 'stone', s.at(0, 8.0, 0), [(0.7, 0), (0.75, 0.3), (0.5, 0.55), (0.56, 0.8), (0.3, 1.1), (0.36, 1.25), (0.12, 1.7), (0.02, 2.2)], 10, '#efc9b2')
    for side in (-1, 1):
        lathe(b, 'stone', s.at(side * (half + pier / 2), 7.05, 0), [(0.5, 0), (0.55, 0.22), (0.36, 0.45), (0.4, 0.6), (0.18, 0.85), (0.02, 1.35)], 10, '#efc9b2')
        if detail == 0:
            q = Spot(*[s.at(side * (half + pier / 2), 0, 0)[i] for i in (0, 2)], s.yaw, s.base)
            for t in (q, q.turned(2)):
                t.box(b, 'dark', 0, 4.6, deep / 2 + 0.02, 0.6, 1.2, 0.03, '#a2705a', skip=('back',))


def dabu(b, hard, ground, detail):
    """The low brick platform where masked dances are held."""
    s = Spot(6187.2, 1977.0, 0.12, ground(6187.2, 1977.0))
    terrace(b, hard, s, 8.4, 5.0, -0.3, 0.42, detail, courses=False)


def bhairavnath(b, hard, shapes, ground, detail, lists):
    """Bhairavnath, the oblong temple with three roofs, the top one gilt with a row of seven finials;
    its front looks west across Taumadhi."""
    c, yaw, w, d = fit([tuple(p) for p in shapes['bhairavnath']], WEST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    terrace(b, hard, s, w - 0.6, d - 0.6, -0.3, 0.5, detail)
    hw, hd = w / 2 - 2.9, d / 2 - 2.7
    y = 0.5
    walls(b, hard, s, hw, hd, y, 5.6, detail)
    for side, q, half, out in sides(s, hw, hd):
        if side == 0:
            # The front: a gilt panel over the small opening where offerings are made, no door.
            q.box(b, 'wood', 0, y + 1.35, out + 0.1, 4.6, 2.3, 0.2, OAK_DARK, skip=('back',))
            for x in (-1.5, 0, 1.5):
                lattice(b, q, x, y + 0.6, out + 0.22, 1.1, 1.4)
            q.box(b, 'gilt', 0, y + 2.75, out + 0.18, 3.0, 0.55, 0.2, GILT)
            if detail < 2:
                ball(b, 'gilt', q.at(0, y + 2.75, out + 0.34), (0.2, 0.24, 0.1), '#b98a2c', q.yaw, detail)
        else:
            door(b, q, y + 0.2, out, 1.4, 2.0, detail)
            for x in (-1, 1):
                window(b, q, x * half * 0.6, y + 0.9, out, 0.9, 1.2, detail)
        q.box(b, 'wood', 0, y + 3.3, out + 0.1, half * 2 + 0.3, 0.22, 0.24, OAK)
        row(b, q, half, out, y + 3.8, 1.15, 5, detail, gilt=side == 0, fill=0.6)
    y += 5.6
    plan = (((w / 2 + 0.1, d / 2 + 0.1), (hw * 0.86, hd * 0.82), 1.75, 2.05), ((w / 2 - 1.7, d / 2 - 1.6), (hw * 0.62, hd * 0.6), 1.45, 1.75), ((w / 2 - 3.2, d / 2 - 3.0), None, 1.7, 0))
    for k, ((ew, ed), nxt, rise, tall) in enumerate(plan):
        struts(b, s, hw, hd, y, ew - hw, detail)
        if nxt:
            roof(b, s, ew, ed, y, nxt[0], nxt[1], rise, detail)
            y += rise
            hw, hd = nxt
            walls(b, None, s, hw, hd, y - 0.1, tall + 0.1, detail)
            for _, q, half, out in sides(s, hw, hd):
                row(b, q, half, out, y + 0.4, tall - 0.95, max(3, int(half)), detail)
            y += tall
        else:
            ridge = max(0.4, ew - ed)
            roof(b, s, ew, ed, y, ridge, 0.15, rise, detail)
            for a in range(4):  # sheets of gilt copper over the top roof
                q = s.turned(a)
                half, out, top, back = (ew, ed, ridge, 0.15) if a % 2 == 0 else (ed, ew, 0.15, ridge)
                b.face('gilt', [q.at(-half, y + 0.13, out), q.at(half, y + 0.13, out), q.at(top, y + rise + 0.13, back), q.at(-top, y + rise + 0.13, back)], '#c79a3e')
            for i in range(7):
                finial(b, s.at((i - 3) * ridge / 3, y + rise + 0.1, 0), 0.85 if i == 3 else 0.55, sides=8 if detail == 0 else 5)
            # The gilt ribbon that hangs from the top down the front, for the god to come down by.
            for sign in (1, -1):
                q = [s.at(-0.14, 6.9, w * 0 + d / 2 + 0.25), s.at(0.14, 6.9, d / 2 + 0.25), s.at(0.14, y + 0.1, ed + 0.12), s.at(-0.14, y + 0.1, ed + 0.12)]
                b.face('gilt', q if sign > 0 else q[::-1], '#e6cf96')
    for side in (-1, 1):
        if detail == 0:
            lion(b, s, side * 1.6, 0.5, d / 2 - 1.0, 0.9)


def pavilion(b, hard, spot, w, d, detail, storeys=(2.6, 1.3), plinth=0.5, open_=True):
    """A small pavilion with two roofs: open below, a carved room above."""
    terrace(b, hard, spot, w, d, -0.3, plinth, detail, courses=False)
    hw, hd = w / 2 - 0.6, d / 2 - 0.6
    y = plinth
    if open_:
        for side, s, half, out in sides(spot, hw, hd):
            arcade(b, s, -half, half, y, out, storeys[0] - 0.27, 2 if half < 3 else 3, detail, thick=0.24, hard=hard)
        spot.box(b, 'brick', 0, y + storeys[0] / 2, 0, hw * 0.9, storeys[0], hd * 0.9, WHITE, skip=('top', 'bottom'))
    else:
        walls(b, hard, spot, hw, hd, y, storeys[0], detail)
        for _, s, half, out in sides(spot, hw, hd):
            door(b, s, y + 0.2, out, 1.1, min(2.0, storeys[0] - 0.9), detail)
            if half > 2.4:
                for x in (-1, 1):
                    window(b, s, x * half * 0.62, y + 0.8, out, 0.8, 1.1, detail)
    y += storeys[0]
    reach = 1.15
    for k in range(len(storeys)):
        last = k == len(storeys) - 1
        struts(b, spot, hw, hd, y, reach, detail)
        iw, idp = (0.18, 0.18) if last else (hw * 0.68, hd * 0.68)
        rise = max(1.0, hw * 0.62) if last else 0.95
        roof(b, spot, hw + reach, hd + reach, y, iw, idp, rise, detail)
        y += rise
        if not last:
            hw, hd = iw, idp
            walls(b, None, spot, hw, hd, y - 0.1, storeys[k + 1] + 0.1, detail)
            for _, s, half, out in sides(spot, hw, hd):
                row(b, s, half, out, y + 0.3, storeys[k + 1] - 0.65, max(1, int(half * 2 / 1.3)), detail)
            y += storeys[k + 1]
            reach = 0.95
    pinnacle(b, spot.at(0, y - 0.12, 0), 0.6)


# ---- the two squares ----------------------------------------------------------------------------------

def gather(detail, lists, before):
    """The lions set down since `before` belong to this square, not to Basantapur."""
    for key in [k for k in LIONS if k not in before]:
        found = LIONS.pop(key)
        if detail == 0:
            lists['lions'].append(found)


def durbar(detail, ground, solid, data, world, lists):
    b, shapes, before = Build(), data['shapes'], set(LIONS)
    hard = solid if detail == 0 else None
    carpet(b, 'herring', DURBAR, ground, '#dfae98', (2.0, 4.0, 8.0)[detail], lambda i, j: 0.88 + 0.12 * chance(i // 3, j // 3))
    white_gate(b, hard, ground, detail)
    # By the gate, the three little temples of the four holy places.
    for name, facing, h in (('rameshwar', EAST, 3.7), ('rameshwar_small', WEST, 3.0), ('badrinath', EAST, 3.6)):
        c, yaw, w, d = fit([tuple(p) for p in shapes[name]], facing)
        s = Spot(c[0], c[1], yaw, ground(*c))
        if name == 'rameshwar':  # four pillars and a white dome
            terrace(b, hard, s, w, d, -0.3, 0.45, detail, courses=False)
            for _, q, half, out in sides(s, w / 2 - 0.55, d / 2 - 0.55):
                arcade(b, q, -half, half, 0.45, out, 2.1, 2, detail, 'stone', PALE, 0.24, hard)
            s.box(b, 'render', 0, 2.95, 0, w - 0.5, 0.35, d - 0.5, '#e9e4d8')
            lathe(b, 'render', s.at(0, 3.1, 0), [(1.7, 0), (1.75, 0.5), (1.35, 1.2), (0.6, 1.7), (0.2, 1.85)], (16, 10, 6)[detail], '#e9e4d8')
            finial(b, s.at(0, 4.9, 0), 0.4)
        else:
            clay_shikhara(b, hard, s, w, d, ((0, 0.4),), min(w, d) * 0.36, h * 0.42, h * 0.62, min(2, detail + 1), corner=0.0, niches=0.0, pillars=1)
    c, yaw, w, d = fit([tuple(p) for p in shapes['krishna']], NORTH)
    s = Spot(c[0], c[1], yaw, ground(*c))
    # Heights as mapped: plinth 1.7, eaves 6.7 and 11, top 14.
    two_roofs(b, hard, s, dict(steps=((13.0, 12.4, 0.85), (10.6, 10.2, 1.7)), walls=(3.55, 3.35), eave=6.6, spread=(6.9, 6.6), upper=(2.2, 2.1), rise=2.6, second=10.9, cap=(4.0, 3.8), peak=2.6), detail, 'krishna')
    dabu(b, hard, ground, detail)
    c = fit([tuple(p) for p in shapes['kedarnath']], NORTH)[0]
    s = Spot(c[0], c[1], NORTH, ground(*c))
    terrace(b, hard, s, 9.6, 8.6, -0.3, 1.0, detail)
    top = 1.0
    terrace(b, hard, s, 6.7, 6.6, 1.0, 1.55, detail, 'brick', '#f0cdb8', courses=False)
    top = shikhara(b, hard, s, 1.55, 2.45, 2.9, 7.0, 'brick', '#f2d2bf', detail, trim=CLAY, corner=0, niches=1.35, pillars=3)
    finial(b, s.at(0, top - 0.1, 0), 0.75)

    museum(b, hard, shapes, ground, detail, lists)
    lal_baithak(b, hard, shapes, ground, detail)
    golden_gate(b, hard, shapes, ground, detail)
    fifty_five(b, hard, shapes, ground, detail, lists)
    # The palace behind: Mul Chowk and its neighbours round their courts, and Thanthu Durbar.
    court(b, hard, data['chowk'], ground, 7.4, detail, 2)
    for x in (6229.0, 6232.0, 6235.0):  # over Taleju's side of Mul Chowk
        finial(b, (x, ground(x, 1943) + 9.0, 1943.2 + (x - 6232) * 0.09), 0.8 if x == 6232.0 else 0.55)
    for name in ('thanthu', 'thanthu_west'):
        court(b, hard, [[tuple(p) for p in shapes[name]]], ground, 6.4, detail, 2, slope=1.6)

    kings_column(b, hard, ground, detail)
    taleju_bell(b, hard, ground, detail)
    vatsala(b, hard, ground, detail, lists)
    chyasilin(b, hard, shapes, ground, detail)
    bath(b, hard, shapes, ground, detail)
    c, yaw, w, d = fit([tuple(p) for p in shapes['yaksheswor']], WEST)
    s = Spot(c[0], c[1], yaw, ground(*c))
    two_roofs(b, hard, s, dict(steps=((w - 0.4, d - 0.4, 0.45), (w - 2.6, d - 2.6, 0.95)), walls=(4.6, 4.6), eave=6.6, spread=(8.1, 8.1), upper=(2.9, 2.9), rise=2.75, second=11.3, cap=(5.0, 5.0), peak=3.0), detail, 'yaksheswor')
    if hard is not None or detail < 2:  # its carved gilt pillar-top bells and the lions at the door
        for side in (-1, 1):
            if detail == 0:
                lion(b, s, side * 1.7, 0.95, d / 2 - 1.7, 0.95)

    ring = shapes['south_sattal']
    sattal(b, hard, (tuple(ring[1]), tuple(ring[0])), 3.5, ground, detail, shops=True)
    plain(b, hard, Spot(6236.6, 2001.4, -0.13, ground(6236, 2001)), 4.4, 3.6, 5.0, detail)
    ring = shapes['east_sattal']
    sattal(b, hard, (tuple(ring[1]), tuple(ring[0])), 3.8, ground, detail, upper=True, shops=True)
    sattal(b, hard, (tuple(ring[2]), tuple(ring[5])), 5.2, ground, detail, upper=True)
    c, yaw, w, d = fit([tuple(p) for p in shapes['small_sattal']], WEST)
    plain(b, hard, Spot(c[0], c[1], yaw, ground(*c)), w, d, 5.6, detail)
    siddhi(b, hard, shapes, ground, detail, lists)
    c, yaw, w, d = fit([tuple(p) for p in shapes['vatsala_brick']], SOUTH)
    s = Spot(c[0], c[1], yaw, ground(*c))
    clay_shikhara(b, hard, s, w, d, ((0, 0.6), (0.5, 1.2)), 2.05, 2.6, 5.6, detail, corner=0.6, niches=0.95)
    fasidega(b, hard, shapes, ground, detail, lists)
    # Tadhunchen Bahal, the old monastery round its court.
    outer = [tuple(p) for p in shapes['tadhunchen']]
    court(b, hard, [outer, moved(outer, -6.2)], ground, 7.6, detail, 3, valance=True)

    # The lion pair: moved to either side of the lane the map puts them on.
    for x, z in ((6302.9, 1977.7), (6311.4, 1981.6)):
        s = Spot(x, z, WEST - 0.35, ground(x, z))
        block(b, s, 0, -0.1, 0, 1.5, 1.2, 2.0, colour=STONE_DARK)
        if detail == 0:
            lion(b, s, 0, 1.1, 0, 1.7)
        if hard is not None:
            s.box(hard, 'collision', 0, 1.1, 0, 1.5, 2.6, 2.0)
    # Small domed shrines beside the palace and below Siddhi Laxmi.
    for x, z, k, mat, colour in ((6272.7, 1977.6, 0.95, 'stone', CLAY), (6283.6, 1977.2, 0.8, 'stone', PALE), (6313.2, 1951.8, 1.3, 'stone', PALE)):
        little_shrine(b, hard, (x, ground(x, z), z), 0, detail, k, mat, colour, dome=True)
    # Souvenir racks on the open ground, and blue sheets over them.
    for i, (x, z, yaw) in enumerate(((6239.6, 1994.0, NORTH + 0.12), (6222.0, 1992.6, NORTH + 0.12), (6212.5, 1991.4, NORTH + 0.12), (6264.4, 1992.0, WEST))):
        s = Spot(x, z, yaw, ground(x, z))
        if detail < 2:
            for u in (-0.85, 0.85):
                wares(b, Spot(*[s.at(u, 0, 0)[k] for k in (0, 2)], yaw, s.base), 0, 1.5, detail, i + (0 if u < 0 else 1))
        if i in (1, 3):
            awning(b, s, 0, 2.35, -0.5, 3.6, 1.8)
        if hard is not None:
            s.box(hard, 'collision', 0, 0.9, 0, 3.3, 1.8, 0.3)
    gather(detail, lists, before)
    if detail == 0:
        lists['flocks'] += [[6225.0, 1983.0, 6, 60], [6296.0, 1974.5, 3, 25]]
        lists['trees'] += [[6316.0, 1946.5, 1.5], [6315.5, 1938.0, 1.3], [6172.0, 1950.0, 1.1], [6192.6, 1956.0, 1.2], [6246.8, 1959.5, 0.7]]
    return b


def taumadhi(detail, ground, solid, data, world, lists):
    b, shapes, before = Build(), data['shapes'], set(LIONS)
    hard = solid if detail == 0 else None
    carpet(b, 'slabs', TAUMADHI, ground, '#efe3d2', (2.0, 4.0, 8.0)[detail], lambda i, j: 0.84 + 0.16 * chance(i // 2, j // 2))
    nyatapola(b, hard, data, ground, detail, lists)
    bhairavnath(b, hard, shapes, ground, detail, lists)
    # Cafe Nyatapola, the old pagoda-shaped house in the middle of the square.
    c, yaw, w, d = fit([tuple(p) for p in shapes['cafe']], EAST)
    pavilion(b, hard, Spot(c[0], c[1], yaw, ground(*c)), w - 0.6, d - 0.6, detail, (2.9, 2.2, 1.2), 0.4, open_=False)
    s = Spot(BETAL[0], BETAL[1], WEST - 0.18, ground(*BETAL))
    pavilion(b, hard, s, 6.0, 5.4, detail, (2.7, 1.2), 0.6)
    # The dance platform before Nyatapola's stairs, and racks beside the way to Durbar Square.
    if detail < 2:
        for i, (x, z, yaw) in enumerate(((6349.5, 2075.8 + 5.5, WEST - 0.18),)):
            wares(b, Spot(x - 1.6, z, yaw, ground(x, z)), 0, 1.5, detail, i)
    gather(detail, lists, before)
    if detail == 0:
        lists['flocks'] += [[6334.0, 2090.0, 5, 45]]
    return b


def clears(name):
    """Ground where the generated town leaves no house."""
    data = outlines()
    s = data['shapes']
    grown = lambda *names: [moved([tuple(p) for p in s[n]], 1.0) for n in names]
    if name == 'taumadhi':
        return [TAUMADHI] + grown('nyatapola', 'bhairavnath', 'cafe')
    return [DURBAR, [tuple(p) for p in data['chowk'][0]]] + grown('palace', 'thanthu', 'thanthu_west', 'rameshwar', 'rameshwar_small', 'badrinath', 'krishna', 'kedarnath', 'siddhi',
                                                                   'vatsala_brick', 'fasidega', 'chyasilin', 'yaksheswor', 'south_sattal', 'east_sattal', 'small_sattal', 'tadhunchen')
