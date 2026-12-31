# The ring of houses facing Boudhanath, its paving, Guru Lhakhang and the gate to the main road, in four
# quarters (north, east, south, west), so that only the one the rider stands before is drawn at its finest.
#
# Measured (OpenStreetMap, scripts/make-boudha.py): the outline of every house numbered below, Guru Lhakhang
# and the spot of its bell. Where a mapped house reaches on to the game's road it is cut back to the kerb.
# ESTIMATED from photos (references/README.md): floors, colours, windows, roofs and what each shop sells;
# which photo shows which house, except Guru Lhakhang, the corner house with arched windows in the
# north-east, Cafe du Temple's red front and the salmon, red and green row in the east. The map has a gap
# in the west where photos show houses: those five (`FILL`) are drawn in. The gate follows one night photo.
# Shop names are made up.
import math
from common import Build, chance, inside, seg_distance
from bhaktapur import ball, carpet, limb, moved
from boudha import (GILT, DARK_GILT, LIME, YELLOW, art, buddha, outlines, picture, turned, wheel, tinted, mix)
from temples import Spot, beam, cap, edges_of

GROUND, STOREY = 3.05, 2.85
TIMBER, TIMBER_DARK = '#7a4630', '#4b2b1e'
B = 'brick'
R = 'render'
RED, BROWN, SALMON, MINT, CREAM, WHITE, OCHRE, GOLD, PINK, ROSE = '#a8452f', '#8f3f2c', '#d99c7c', '#9fcfae', '#ead9a2', '#ece8dd', '#d99a3c', '#dda32c', '#d8a090', '#b5523c'

# id: floors, wall, tint, windows, top, and what else it has. Windows: 0 brown shutters, 1 white frames,
# 2 dark arched, 3 Tibetan red and gold, 4 carved lattice, 5 green shutters, 6 tall timber, 7 shop glass.
HOUSES = {
    'n': {
        912262534: (3, R, WHITE, 'arch', 'pent', 'cafe'), 912262535: (3, R, WHITE, 'newar', 'pent', ''), 912262536: (3, R, CREAM, 'plain', 'parapet', 'tank'),
        520756005: (3, R, OCHRE, 'green', 'pent', ''), 517234573: (3, B, '#ffffff', 'newar', 'pent', 'balcony'), 911869006: (3, R, RED, 'plain', 'parapet', 'tank'),
        911869007: (4, B, '#ffffff', 'newar', 'pent', 'cafe'), 911869008: (4, B, '#f2d0bc', 'white', 'rail', 'balcony tank'), 911869009: (3, R, CREAM, 'tibet', 'wheels', ''), 911869010: (4, B, '#ffffff', 'arch', 'rail', 'cafe'),
        912262363: (3, B, '#e8b8a0', 'newar', 'pent', 'balcony'), 912261799: (3, B, '#ffffff', 'tall', 'pent', 'balcony tank'), 912261800: (3, R, ROSE, 'arch', 'pent', 'cafe'), 517236635: (3, R, WHITE, 'archdark', 'gable', ''),
        517236636: (3, R, WHITE, 'archdark', 'gable', 'tank'),
    },
    'e': {
        209312611: (4, R, CREAM, 'tibet', 'wheels', 'balcony'), 912264176: (3, B, '#ffffff', 'plain', 'parapet', 'tank'), 912264293: (3, B, '#ffffff', 'arch', 'rail', 'cafe balcony'), 912264294: (4, R, SALMON, 'white', 'rail', 'tank'),
        912264291: (4, B, '#f6d8c6', 'arch', 'pent', 'cafe'), 912264290: (4, B, '#ffffff', 'white', 'rail', 'tank sheet'), 912264292: (3, B, '#ffffff', 'arch', 'rail', 'cafe'), 911869017: (3, R, RED, 'plain', 'parapet', 'tank'),
        912264454: (3, R, ROSE, 'white', 'parapet', 'balcony tank'), 912264453: (3, R, SALMON, 'white', 'rosettes', 'cafe'), 912264591: (3, R, BROWN, 'plain', 'dormers', 'tank'), 912264590: (3, R, MINT, 'plain', 'pentwheels', 'cafe'),
        912264589: (3, B, '#ffffff', 'newar', 'pent', 'balcony'), 912264741: (2, R, CREAM, 'plain', 'sheet', ''), 912269948: (3, B, '#f0c8b4', 'plain', 'sheet', ''), 912269947: (4, B, '#ffffff', 'white', 'rail', 'tank sheet'),
        912269941: (3, B, '#ffffff', 'newar', 'pent', ''), 912269942: (2, R, ROSE, 'plain', 'sheet', ''),
    },
    's': {
        211905448: (4, B, '#f4d0ba', 'arch', 'rail', 'cafe'), 912269936: (3, B, '#ffffff', 'plain', 'pent', 'balcony'), 912269935: (4, B, '#ffffff', 'white', 'rail', 'tank sheet'), 912270352: (3, R, RED, 'tall', 'pent', 'cafe'),
        912270787: (3, R, CREAM, 'newar', 'wheels', 'balcony'), 912276777: (4, B, '#ffffff', 'white', 'rail', 'tank sheet'), 912276969: (3, B, '#ffffff', 'newar', 'pent', 'balcony cafe'), 912276518: (4, R, PINK, 'white', 'rail', 'tank'),
        912276521: (3, R, WHITE, 'arch', 'pent', 'cafe balcony'), 912276520: (3, B, '#e6b49c', 'arch', 'pent', ''), 912276519: (3, B, '#e6b49c', 'arch', 'rail', 'tank'), 911869018: (3, B, '#ffffff', 'plain', 'pent', 'tank cafe'),
        911869019: (4, R, BROWN, 'white', 'rail', 'balcony tank'), 912278963: (3, B, '#ffffff', 'newar', 'pent', 'balcony'), 912278964: (3, R, OCHRE, 'tibet', 'wheels', 'cafe'), 912278965: (3, B, '#f2ccb8', 'arch', 'pent', ''),
        912278083: (4, B, '#ffffff', 'white', 'rail', 'tank sheet'),
    },
    'w': {
        912280177: (3, R, RED, 'plain', 'pent', 'balcony'), 912280176: (3, B, '#ffffff', 'white', 'rail', 'tank sheet'), 911869029: (3, B, '#ffffff', 'plain', 'sheet', ''),
        912280174: (3, B, '#ffffff', 'tall', 'pent', 'balcony cafe'), 912280388: (3, R, ROSE, 'arch', 'pent', 'cafe'), 209312596: (3, B, '#e6ac90', 'newar', 'pent', 'tank'),
    },
}
# The western houses the map leaves out: along the ring from south to north, metres from the valley's middle.
FILL = [
    ([(-354.2, -3444.6), (-357.2, -3452.4), (-365.6, -3449.4), (-362.4, -3441.6)], (3, R, WHITE, 'tall', 'pent', 'balcony')),
    ([(-357.2, -3452.4), (-357.6, -3461.6), (-366.0, -3461.6), (-365.6, -3452.6)], (3, B, '#ffffff', 'newar', 'pent', 'cafe balcony')),
    ([(-357.6, -3465.2), (-357.6, -3473.0), (-364.0, -3473.0), (-363.6, -3465.2)], (3, R, CREAM, 'plain', 'wheels', 'balcony')),
    ([(-357.4, -3483.4), (-357.0, -3490.0), (-366.6, -3491.4), (-367.0, -3483.6)], (3, R, ROSE, 'arch', 'dormers', 'cafe')),
]
GOMPA = [(-357.6, -3473.0), (-357.4, -3483.4), (-364.6, -3483.4), (-364.6, -3473.0)]
SAKYA, GURU, HALL, KIOSK = 209530023, 520755992, 517239902, 517160028

# The row behind, seen over the ring's roofs and down the lanes: every other mapped house within 88 m. No
# photo shows them singly, so their looks are dealt out by chance from what the user's aerial picture shows.
def behind(data):
    known = {str(k) for houses in HOUSES.values() for k in houses} | {str(k) for k in (SAKYA, GURU, HALL, KIOSK)}
    out = {q: {} for q in HOUSES}
    for k, ring in data['houses'].items():
        if k in known:
            continue
        x, z = sum(p[0] for p in ring) / len(ring) - data['centre'][0], sum(p[1] for p in ring) / len(ring) - data['centre'][1]
        size = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1]))) / 2
        q = 'nesw'[int(((math.atan2(x, -z) + math.pi / 4) % math.tau) / (math.pi / 2))]
        c = lambda n: chance(int(k) % 9973, n)
        gold = size > 140 and x < -40  # monasteries and their guest houses stand to the west and north-west
        wall = (R, (GOLD, OCHRE)[int(c(1) * 2)]) if gold else ((B, ('#ffffff', '#f2d0bc', '#e6b49c')[int(c(2) * 3)]) if c(3) < 0.45 else (R, (CREAM, WHITE, SALMON, PINK, '#c9d2cf', '#d9cbb0', MINT)[int(c(4) * 7)]))
        top = 'wheels' if gold else ('rail', 'parapet', 'sheet', 'pent', 'rail')[int(c(5) * 5)]
        out[q][int(k)] = (3 + int(c(6) * 2.4) if size > 40 else 2, *wall, 'tibet' if gold else ('plain', 'white', 'plain')[int(c(7) * 3)], top, ' '.join(e for e, n, p in (('tank', 8, 0.65), ('sheet', 9, 0.4), ('cafe', 10, 0.25)) if c(n) < p))
    return out


QUARTERS = {'boudha-n': 'n', 'boudha-e': 'e', 'boudha-s': 's', 'boudha-w': 'w'}
SHEETS = ('#8e5245', '#5d7488', '#7d4a40', '#6c8580', '#8d8680')
CLOTHS = ('#b8303a', '#e0a81e', '#2f6fae', '#7d3f98', '#3c8d76', '#d9812b', '#e6dfcf', '#8e2430')


def kerbed(ring, roads, spare=0.25):
    """An outline cut back wherever it reaches on to a road."""
    ring = [tuple(p) for p in ring]
    for _ in range(8):
        cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
        worst = None
        for p, q in zip(ring, ring[1:] + ring[:1]):
            n = max(1, int(math.dist(p, q) / 0.5))
            for i in range(n):
                x, z = p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n
                for a, c, half in roads:
                    over = half + spare - seg_distance((x, z), a, c)
                    if over > 0.02 and (worst is None or over > worst[0]):
                        worst = (over, (x, z), a, c, half)
        if not worst:
            return ring
        _, p, a, c, half = worst
        dx, dz = c[0] - a[0], c[1] - a[1]
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
        near = (a[0] + dx * t, a[1] + dz * t)
        n = math.hypot(dx, dz)
        nx, nz = -dz / n, dx / n
        if (cx - near[0]) * nx + (cz - near[1]) * nz < 0:
            nx, nz = -nx, -nz
        far = lambda q: (q[0] - near[0]) * nx + (q[1] - near[1]) * nz - half - spare
        out = []
        for q, r in zip(ring, ring[1:] + ring[:1]):
            f, g = far(q), far(r)
            if f >= 0:
                out.append(q)
            if (f >= 0) != (g >= 0):
                k = f / (f - g)
                out.append((q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k))
        if len(out) < 3:
            return ring
        ring = [p for i, p in enumerate(out) if math.dist(p, out[i - 1]) > 0.15]
    return ring


# ---- the parts of a front ------------------------------------------------------------------------------

STYLE = {'plain': 0, 'white': 1, 'arch': 2, 'archdark': 2, 'tibet': 3, 'newar': 4, 'green': 5, 'tall': 6}


def window(b, w, u, y, wide, high, kind, detail, seed=0.0):
    """One window: its picture, and round it what gives it depth."""
    k = STYLE[kind]
    if detail == 2:
        picture(b, w, u - wide / 2, u + wide / 2, y, y + high, 0.03, 'window', k)
        return
    if kind in ('arch', 'archdark'):
        r, n = wide / 2, 8 if detail == 0 else 4
        g = 0.16
        trim = '#ece6da' if kind == 'arch' else '#3a2a24'
        shape = lambda q, v: [w.at(u - q, y - (0.0 if q == r else 0.05), v), w.at(u + q, y - (0.0 if q == r else 0.05), v)] + [w.at(u + q * math.cos(i * math.pi / n), y + high - r + q * 0.9 * math.sin(i * math.pi / n), v) for i in range(n + 1)]
        b.face('render', shape(r + g, 0.05), trim)
        (u0, v0), _, (u1, v1), _ = art('window', k)
        uv = [(0, 0), (1, 0)] + [(0.5 + 0.5 * math.cos(i * math.pi / n), 1 - (r - r * 0.9 * math.sin(i * math.pi / n)) / high) for i in range(n + 1)]
        b.face('boudhaart', shape(r, 0.08), '#ffffff', uv=[(u0 + (u1 - u0) * p, v0 + (v1 - v0) * q) for p, q in uv])
        if detail == 0:
            w.box(b, 'render', u, y - 0.09, 0.1, wide + 0.46, 0.13, 0.22, trim, skip=('back',))
        return
    picture(b, w, u - wide / 2, u + wide / 2, y, y + high, 0.07, 'window', k)
    if kind == 'tibet':
        g = 0.2
        b.face('paint', [w.at(u - wide / 2 - g * 1.6, y - 0.12, 0.03), w.at(u + wide / 2 + g * 1.6, y - 0.12, 0.03), w.at(u + wide / 2 + g * 0.8, y + high + 0.1, 0.03), w.at(u - wide / 2 - g * 0.8, y + high + 0.1, 0.03)], '#1f1c1e')
        w.box(b, 'wood', u, y + high + 0.16, 0.17, wide + 0.6, 0.12, 0.34, '#7a2c22', skip=('back',))
        w.box(b, 'paint', u, y + high + 0.27, 0.23, wide + 0.8, 0.1, 0.46, '#2f5f7a' if detail == 0 else '#7a2c22', skip=('back',))
        if detail == 0:
            picture(b, w, u - wide / 2 - 0.35, u + wide / 2 + 0.35, y + high + 0.34, y + high + 0.5, 0.42, 'cornice')
            w.box(b, 'tiles', u, y + high + 0.54, 0.26, wide + 1.0, 0.08, 0.54, '#c79a5a', skip=('back',))
        return
    wood = {'white': '#d8d2c6', 'green': '#e6dcc4'}.get(kind, TIMBER)
    mat = 'render' if kind in ('white', 'green') else 'wood'
    w.box(b, mat, u, y + high + 0.08, 0.1, wide + (0.5 if kind == 'newar' else 0.24), 0.14, 0.2, wood, skip=('back',) if detail == 0 else ('back', 'left', 'right', 'top'))
    w.box(b, mat, u, y - 0.07, 0.11, wide + (0.42 if kind == 'newar' else 0.26), 0.12, 0.24, wood, skip=('back',) if detail == 0 else ('back', 'left', 'right', 'bottom'))
    if detail == 0:
        for side in (-1, 1):
            w.box(b, mat, u + side * (wide / 2 + 0.05), y + high / 2, 0.08, 0.11, high, 0.16, wood, skip=('back', 'top', 'bottom'))
        if kind == 'newar':
            w.box(b, 'wood', u, y + high + 0.2, 0.08, wide + 0.24, 0.1, 0.14, TIMBER_DARK, skip=('back',))
        if kind in ('plain', 'green', 'tall') and seed < 0.62:  # leaves standing open
            for side in (-1, 1):
                if chance(seed, side, 3) < 0.25:
                    continue
                o = 0.3 + 0.3 * chance(seed, side)
                p, q = w.at(u + side * wide / 2, y, 0.13), w.at(u + side * (wide / 2 + 0.42 * math.cos(o)), y, 0.13 + 0.42 * math.sin(o))
                face = [p, q, (q[0], q[1] + high, q[2]), (p[0], p[1] + high, p[2])]
                tone = '#2f6b52' if kind == 'green' else TIMBER
                b.face('wood', face, tone)
                b.face('wood', face[::-1], tone)


def rails(b, w, u0, u1, y, v, high, detail, colour='#3a3a3c', gap=0.24, solid_=None):
    """A railing; from further off only its rails."""
    if detail == 2:
        return
    m, wide = (u0 + u1) / 2, abs(u1 - u0)
    w.box(b, 'metal', m, y + high, v, wide, 0.05, 0.05, colour)
    if detail == 0:
        w.box(b, 'metal', m, y + 0.12, v, wide, 0.04, 0.04, colour)
        n = max(2, int(wide / gap))
        for i in range(n + 1):
            u = u0 + (u1 - u0) * i / n
            w.box(b, 'metal', u, y + high / 2, v, 0.028 if i % 6 else 0.05, high, 0.028, colour, skip=('top', 'bottom', 'back') if i % 6 else ('top', 'bottom'))
    else:
        w.box(b, 'metal', m, y + high * 0.5, v, wide, 0.04, 0.04, colour, skip=('top', 'bottom'))


def balcony(b, w, half, y, detail, seed):
    """A wooden balcony along a front, on brackets."""
    deep = 0.95
    w.box(b, 'wood', 0, y - 0.08, deep / 2, half * 2, 0.16, deep, TIMBER_DARK, skip=('back',))
    if detail == 2:
        w.box(b, 'wood', 0, y + 0.45, deep, half * 2, 0.9, 0.05, TIMBER, skip=('back',))
        return
    n = max(2, round(half * 2 / 1.5))
    for i in range(n + 1):
        u = -half + 0.05 + (half * 2 - 0.1) * i / n
        w.box(b, 'wood', u, y + 1.1, deep - 0.06, 0.1, 2.2, 0.1, TIMBER, skip=('top', 'bottom'))
        if detail == 0:
            beam(b, 'wood', w.at(u, y - 0.75, 0.02), w.at(u, y - 0.12, deep - 0.1), 0.1, TIMBER)
    w.box(b, 'wood', 0, y + 0.95, deep - 0.06, half * 2, 0.08, 0.12, TIMBER_DARK)
    w.box(b, 'wood', 0, y + 2.2, deep - 0.06, half * 2, 0.14, 0.14, TIMBER_DARK)
    if chance(seed, 4) < 0.5:
        for i in range(n):  # carved panels
            a = -half + 0.12 + (half * 2 - 0.1) * i / n
            c = a + (half * 2 - 0.1) / n - 0.14
            for sign in (1, -1):
                q = [w.at(a, y + 0.1, deep - 0.05), w.at(c, y + 0.1, deep - 0.05), w.at(c, y + 0.9, deep - 0.05), w.at(a, y + 0.9, deep - 0.05)]
                b.face('lattice', q if sign > 0 else q[::-1], '#ffffff', uv=[(0, 0), ((c - a) / 0.8, 0), ((c - a) / 0.8, 1), (0, 1)])
    elif detail == 0:
        m = int(half * 2 / 0.2)
        for i in range(m):
            w.box(b, 'wood', -half + 0.15 + (half * 2 - 0.3) * i / (m - 1), y + 0.48, deep - 0.06, 0.05, 0.88, 0.05, '#8a5a3c', skip=('top', 'bottom', 'back'))
    if detail == 0:  # potted flowers along the rail
        for i in range(int(half * 2 / 0.8)):
            if chance(seed, i, 6) < 0.5:
                u = -half + 0.4 + i * 0.8
                w.box(b, 'brick', u, y + 1.07, deep - 0.02, 0.2, 0.16, 0.18, '#d98f6c', skip=('bottom',))
                b.blob('foliage', w.at(u, y + 1.26, deep - 0.02), 0.2, ('#3f7030', '#5a7f33', '#c2452e', '#d88a2a')[int(chance(i, seed) * 4)], seed=i)


def awning(b, w, u, y, wide, deep, detail, seed):
    """A canvas blind over a shop, striped or plain, with a scalloped edge."""
    pairs = (('#b8322c', '#e9dfcb'), ('#c9772c', '#ecd9ac'), ('#a8443a', '#a8443a'), ('#2d5f9a', '#2d5f9a'), ('#8a3030', '#c9b28a'), ('#3d7a5a', '#e4dfd0'), ('#7a5a42', '#7a5a42'))
    one, two = pairs[int(chance(seed, 3) * len(pairs))]
    n = 1 if detail else max(4, int(wide / 0.28))
    if detail:
        two = one = mix(one, two, 0.4)
    drop = 0.55
    for i in range(n):
        a, c = u - wide / 2 + wide * i / n, u - wide / 2 + wide * (i + 1) / n
        colour = one if i % 2 else two
        b.face('cloth', [w.at(a, y - drop, deep), w.at(c, y - drop, deep), w.at(c, y, 0.05), w.at(a, y, 0.05)], colour)
        b.face('cloth', [w.at(a, y - drop - 0.2, deep), w.at((a + c) / 2, y - drop - 0.26, deep), w.at(c, y - drop - 0.2, deep), w.at(c, y - drop, deep), w.at(a, y - drop, deep)], colour)
    if detail == 0:
        for side in (-1, 1):
            beam(b, 'metal', w.at(u + side * wide / 2, y - drop, deep), w.at(u + side * wide / 2, y - drop - 0.15, 0.05), 0.035, '#55524c')


def goods(b, w, u, wide, detail, seed):
    """What stands before a shop: singing bowls on a table, thangkas on boards, shawls, malas and masks."""
    if detail == 2:
        return
    kind = int(chance(seed, 7) * 5)
    v = 0.75
    if kind in (0, 3):
        w.box(b, 'wood', u, 0.42, v, wide, 0.08, 0.8, TIMBER, skip=('bottom',))
        w.box(b, 'cloth', u, 0.2, v + 0.39, wide, 0.46, 0.02, CLOTHS[int(chance(seed, 2) * 8)], skip=('back',))
        for side in (-1, 1):
            w.box(b, 'wood', u + side * (wide / 2 - 0.05), 0.19, v, 0.08, 0.42, 0.7, TIMBER_DARK, skip=('top', 'bottom'))
        if detail == 0:
            for i in range(int(wide / 0.24)):
                for j in range(3):
                    r = 0.06 + 0.06 * chance(i, j, seed)
                    p = w.at(u - wide / 2 + 0.14 + i * 0.24, 0.46, v - 0.26 + j * 0.25)
                    if kind == 0:
                        turned(b, 'gilt', p, [(r * 0.6, 0), (r, r * 0.55), (r * 1.05, r), (r * 0.92, r), (r * 0.5, r * 0.25)], 6, ('#c79a45', '#8a6a34', '#a97c3a')[(i + j) % 3])
                    else:
                        b.box('cloth', (p[0], p[1] + r * 0.7, p[2]), (r * 2, r * 1.4, r * 2), CLOTHS[(i * 3 + j) % 8], w.yaw, skip=('bottom',))
        else:
            w.box(b, 'gilt', u, 0.53, v, wide * 0.9, 0.12, 0.6, '#a9854a', skip=('bottom', 'back'))
    elif kind in (1, 4):
        n = max(1, int(wide / 0.72))
        for i in range(n):
            q = u - wide / 2 + (i + 0.5) * wide / n
            lean = 0.18
            f = [w.at(q - 0.3, 0.3, v), w.at(q + 0.3, 0.3, v), w.at(q + 0.3, 1.5, v - lean), w.at(q - 0.3, 1.5, v - lean)]
            b.face('boudhaart', f, '#ffffff', uv=art('thangka', int(chance(seed, i) * 8)))
            if detail == 0:
                b.face('wood', [w.at(q - 0.33, 0.24, v - 0.02), w.at(q - 0.33, 1.55, v - lean - 0.02), w.at(q + 0.33, 1.55, v - lean - 0.02), w.at(q + 0.33, 0.24, v - 0.02)], TIMBER_DARK)
                for side in (-1, 1):
                    beam(b, 'wood', w.at(q + side * 0.3, -0.05, v + 0.03), w.at(q + side * 0.3, 1.55, v - lean - 0.02), 0.04, TIMBER_DARK)
    else:
        n = max(3, int(wide / 0.3))
        w.box(b, 'metal', u, 2.0, v - 0.1, wide, 0.04, 0.04, '#6d675e')
        for side in (-1, 1):
            w.box(b, 'metal', u + side * wide / 2, 0.98, v - 0.1, 0.05, 2.1, 0.05, '#6d675e')
        for i in range(n):
            a = u - wide / 2 + wide * i / n
            low = 0.45 + 0.5 * chance(seed, i)
            b.face('cloth', [w.at(a + 0.02, low, v - 0.04), w.at(a + wide / n - 0.02, low + 0.04, v - 0.02), w.at(a + wide / n - 0.03, 1.98, v - 0.1), w.at(a + 0.03, 1.98, v - 0.1)], CLOTHS[int(chance(i, seed) * 8)], shade=[0.85, 0.85, 1, 1])


def shops(b, w, half, wall, detail, seed, awnings=True, spare=9.0):
    """The ground floor: open shops between piers, signs over them, blinds and goods before them.
    `spare` is how far it is to the road: nothing is set out where there is no room."""
    mat, tint = wall
    n = max(1, round(half * 2 / 3.0))
    bay = half * 2 / n
    w.box(b, 'stone', 0, 0.06, 0.22, half * 2, 0.42, 0.5, '#b5aca0', skip=('bottom', 'back'))
    for i in range(n):
        u, s = -half + (i + 0.5) * bay, seed * 13.7 + i * 2.31
        wide = bay - 0.55
        glow = 0.95 if detail == 0 else 0.8
        picture(b, w, u - wide / 2, u + wide / 2, 0.26, 2.5, 0.03, 'shop', int(chance(s, 1) * 8), shade=[glow] * 4)
        if detail < 2:
            for side in (-1, 1):
                w.box(b, 'wood', u + side * wide / 2, 1.36, 0.08, 0.1, 2.24, 0.16, TIMBER_DARK, skip=('back', 'top', 'bottom'))
        if detail == 0:
            w.box(b, 'wood', u, 2.54, 0.1, wide + 0.16, 0.12, 0.2, TIMBER_DARK, skip=('back',))
            for side in (-1, 1):  # folded doors, and a thangka hung on one of them
                if chance(s, side) < 0.6:
                    w.box(b, 'wood', u + side * (wide / 2 + 0.04), 1.38, 0.2, 0.06, 2.1, 0.26, TIMBER)
            if chance(s, 5) < 0.5:
                picture(b, w, u + bay / 2 - 0.27, u + bay / 2 + 0.25, 1.0, 2.2, 0.06, 'thangka', int(chance(s, 6) * 8))
        k = int(chance(s, 9) * 24)
        sw = min(wide, 2.9)
        picture(b, w, u - sw / 2, u + sw / 2, 2.62, 3.12, 0.3 if detail < 2 else 0.05, 'sign', k)
        if detail == 0:
            w.box(b, 'metal', u, 2.87, 0.24, sw + 0.06, 0.56, 0.1, '#4b4640', skip=('back',))
        if awnings and chance(s, 11) < 0.72 and spare > 1.7:
            awning(b, w, u, 2.62, bay - 0.15, min(1.55, spare - 0.2), detail, s)
        if spare > 1.5:
            goods(b, w, u, wide * 0.8, detail, s)


def parasol(b, p, detail, seed=0):
    """A red and white sunshade with its table and chairs."""
    r, h = 1.25, 2.35
    red = ('#c02a2a', '#e8e4da') if seed % 3 else ('#d8d2c2', '#d8d2c2')
    for k in range(8 if detail == 0 else 4):
        m = 8 if detail == 0 else 4
        a0, a1 = -k * math.tau / m, -(k + 1) * math.tau / m
        rim = lambda a, y: (p[0] + r * math.cos(a), p[1] + y, p[2] + r * math.sin(a))
        b.face('cloth', [rim(a0, h), rim(a1, h), (p[0], p[1] + h + 0.5, p[2])], red[k % 2])
        if detail == 0:
            b.face('cloth', [rim(a0, h - 0.16), rim(a1, h - 0.16), rim(a1, h), rim(a0, h)], red[k % 2])
    if detail == 0:
        b.tube('metal', p, 0.03, 0.03, h + 0.4, 4, '#8a8680', cap=False)
        b.tube('wood', (p[0], p[1] + 0.68, p[2]), 0.5, 0.5, 0.06, 8, '#9a6a44')
        for k in range(3):
            a = k * math.tau / 3 + seed
            c = (p[0] + 0.85 * math.cos(a), p[1] + 0.24, p[2] + 0.85 * math.sin(a))
            b.box('wood', c, (0.42, 0.48, 0.42), '#6f4a32', -a, skip=('bottom',))
            b.box('wood', (c[0] + 0.2 * math.cos(a), c[1] + 0.45, c[2] + 0.2 * math.sin(a)), (0.05, 0.5, 0.42), '#6f4a32', -a, skip=('bottom',))


def tank(b, p, detail, seed):
    black = chance(seed, 1) < 0.6
    turned(b, 'paint', p, [(0.55, 0.35), (0.58, 0.45), (0.58, 1.35), (0.4, 1.6), (0.16, 1.66), (0.16, 1.76), (0.0, 1.78)], 10 if detail == 0 else 5, '#22252a' if black else '#2f66a8')
    b.box('concrete', (p[0], p[1] + 0.18, p[2]), (1.1, 0.4, 1.1), '#a8a298', skip=('bottom',))


def bunting(b, p, q, detail, seed=0):
    """A string of little flags between two roofs."""
    from boudha import FLAGS
    n = int(math.dist(p, q) / (0.42 if detail == 0 else 1.2))
    at = lambda t: tuple(p[i] + (q[i] - p[i]) * t - (0.12 * math.dist(p, q) * 4 * t * (1 - t) if i == 1 else 0) for i in range(3))
    for i in range(n):
        a, c = at(i / n), at((i + 0.8) / n)
        b.face('cloth', [(a[0], a[1] - 0.32, a[2]), (c[0], c[1] - 0.32, c[2]), c, a], FLAGS[(i + seed) % 5])


# ---- a house ---------------------------------------------------------------------------------------------

def faces_of(ring, others, centre, roads, ground):
    """Each wall with its Spot, length and kind: party (against a neighbour), front or side."""
    for w, length in edges_of(ring, ground):
        out = lambda t, d: w.at(t * length, 0, d)
        held = sum(any(inside((p[0], p[2]), o) for o in others) for p in (out(-0.38, 0.5), out(0, 0.5), out(0.38, 0.5)))
        gap = min((seg_distance((w.x, w.z), a, c) - half for a, c, half in roads), default=99)
        to = (centre[0] - w.x, centre[1] - w.z)
        facing = (to[0] * w.v[0] + to[1] * w.v[1]) / math.hypot(*to)
        front = held < 2 and length > 2 and ((facing > 0.55 and math.hypot(*to) < 82) or gap < 4.5)
        yield w, length, 'party' if held >= 2 else 'front' if front else 'side', gap


def roofed(b, w, half, y, wall, top, detail, seed):
    """The head of a front: a skirt of tiles, a parapet, a gable or a rail. Returns nothing."""
    mat, tint = wall
    pent = top in ('pent', 'dormers', 'pentwheels')
    if pent:
        out, back, rise = 0.75, -1.5, 1.25
        n = max(1, round(half * 2 / 2)) if detail == 0 else 1
        for i in range(n):
            a, c = -half - 0.15 + (half * 2 + 0.3) * i / n, -half - 0.15 + (half * 2 + 0.3) * (i + 1) / n
            k = 0.86 + 0.2 * chance(seed, i)
            b.face('tiles', [w.at(a, y - 0.25, out), w.at(c, y - 0.25, out), w.at(c, y + rise, back), w.at(a, y + rise, back)], '#dba088', uv=[(a / 2, 0), (c / 2, 0), (c / 2, 1.35), (a / 2, 1.35)], shade=[k] * 4)
        q = [w.at(-half - 0.15, y - 0.25, out), w.at(half + 0.15, y - 0.25, out), w.at(half + 0.15, y - 0.3, 0), w.at(-half - 0.15, y - 0.3, 0)]
        b.face('wood', q[::-1], TIMBER_DARK)
        w.box(b, 'wood', 0, y - 0.3, out, half * 2 + 0.3, 0.13, 0.07, TIMBER_DARK)
        for side in (-1, 1):
            q = [w.at(side * (half + 0.13), y - 0.27, out), w.at(side * (half + 0.13), y - 0.27, back), w.at(side * (half + 0.13), y + rise, back)]
            b.face(mat, q if side > 0 else q[::-1], tint)
        b.face(mat, [w.at(half + 0.1, y, back), w.at(-half - 0.1, y, back), w.at(-half - 0.1, y + rise, back), w.at(half + 0.1, y + rise, back)], tint)
        if detail == 0:
            for i in range(int(half * 2 / 0.75) + 1):  # struts under the eave
                u = -half + 0.1 + i * 0.75
                if u < half:
                    beam(b, 'wood', w.at(u, y - 0.95, 0.04), w.at(u, y - 0.33, out - 0.12), 0.08, TIMBER)
        if detail < 2 and (top == 'dormers' or chance(seed, 31) < 0.35):
            for i in range(max(1, int(half * 2 / 3.6))):
                m = max(1, int(half * 2 / 3.6))
                u = -half + (i + 0.5) * half * 2 / m
                w.box(b, 'render', u, y + 0.55, -0.25, 1.0, 0.85, 1.2, '#ece8dd', skip=('back', 'bottom'))
                picture(b, w, u - 0.32, u + 0.32, y + 0.25, y + 0.85, 0.37, 'window', 1)
                for side in (-1, 1):
                    q = [w.at(u + side * 0.68, y + 0.86, 0.5), w.at(u, y + 1.32, 0.5), w.at(u, y + 1.32, -1.0), w.at(u + side * 0.68, y + 0.86, -1.0)]
                    b.face('tiles', q if side > 0 else q[::-1], '#dba088')
                b.face('render', [w.at(u - 0.6, y + 0.9, 0.42), w.at(u + 0.6, y + 0.9, 0.42), w.at(u, y + 1.28, 0.42)], '#ece8dd')
        if top == 'pentwheels':
            parapet(b, Spot(*[w.at(0, 0, back)[i] for i in (0, 2)], w.yaw, w.base), half, y + rise - 0.2, wall, 'wheels', detail)
    elif top == 'gable':  # the house's own end stands to the ring
        b.face(mat, [w.at(-half, y, 0), w.at(half, y, 0), w.at(0, y + half * 0.62, 0)], tint)
        run = 9.0
        for side in (-1, 1):
            e = 0.55
            q = [w.at(side * (half + e), y - e * 0.62, 0.6), w.at(0, y + half * 0.62 + 0.03, 0.6), w.at(0, y + half * 0.62 + 0.03, -run), w.at(side * (half + e), y - e * 0.62, -run)]
            b.face('tiles', q if side > 0 else q[::-1], '#b98a76', uv=[(0, 0), (0, 1.4), (run / 2, 1.4), (run / 2, 0)])
            beam(b, 'wood', w.at(side * (half + e), y - e * 0.62 - 0.05, 0.6), w.at(0, y + half * 0.62 - 0.02, 0.6), 0.13, TIMBER_DARK)
        b.face(mat, [w.at(half, y, -run + 0.4), w.at(-half, y, -run + 0.4), w.at(0, y + half * 0.62, -run + 0.4)], tint)
    elif top != 'party':
        parapet(b, w, half, y, wall, top, detail)


def parapet(b, w, half, y, wall, top, detail):
    mat, tint = wall
    if top == 'rail':
        w.box(b, 'concrete', 0, y, 0.25, half * 2 + 0.3, 0.2, 0.9, '#b9b2a6', skip=() if detail == 0 else ('back',))
        rails(b, w, -half, half, y + 0.1, 0.55, 1.0, detail)
        return
    high = {'side': 0.5, 'sheet': 0.4}.get(top, 1.0)
    w.box(b, mat, 0, y + high / 2, -0.11, half * 2, high, 0.22, tint, skip=('bottom',))
    if top in ('side', 'sheet'):
        return
    w.box(b, 'render', 0, y + high, -0.05, half * 2 + 0.1, 0.12, 0.42, '#d8cfc0', skip=('bottom',))
    w.box(b, 'render', 0, y, 0.18, half * 2 + 0.2, 0.18, 0.42, '#d8cfc0', skip=('back',))
    if top == 'wheels':
        n = max(1, round(half * 2 / 6.2))
        for i in range(n):
            picture(b, w, -half + half * 2 * i / n, -half + half * 2 * (i + 1) / n, y + 0.12, y + high - 0.08, 0.02, 'wheels')
    elif top == 'rosettes' and detail < 2:
        n = max(1, round(half * 2 / 1.6))
        for i in range(n):
            u = -half + (i + 0.5) * half * 2 / n
            picture(b, w, u - 0.36, u + 0.36, y + 0.14, y + high - 0.1, 0.02, 'roundel', i % 8)


def house(b, hard, ring, spec, others, centre, roads, ground, detail, seed):
    floors, mat, tint, kind, top, extras = spec
    wall = (mat, tint)
    height = GROUND + (floors - 1) * STOREY + 0.15
    base = min(ground(*p) for p in ring)
    spots = list(faces_of(ring, others, centre, roads, ground))
    fronts = [f for f in spots if f[2] == 'front']
    longest = max(fronts, key=lambda f: f[1]) if fronts else None
    for w, length, sort, gap in spots:
        half = length / 2
        shade = 1.0 if sort != 'party' else 0.8
        # In bands, the lowest dirtier.
        for y0, y1, lo, hi in ((-0.4, GROUND, 0.8, 0.95), (GROUND, height, 0.95, 1.0)):
            b.face(mat, [w.at(-half, y0, 0), w.at(half, y0, 0), w.at(half, y1, 0), w.at(-half, y1, 0)], tint, shade=[lo * shade, lo * shade, hi * shade, hi * shade])
        if hard is not None and sort != 'party':
            hard.face('collision', [w.at(-half, -0.4, 0), w.at(half, -0.4, 0), w.at(half, 7, 0), w.at(-half, 7, 0)])
        if sort == 'party':
            if detail < 2:
                w.box(b, mat, 0, height + 0.2, -0.1, length, 0.4, 0.2, tint, skip=('bottom',))
            continue
        main = longest is not None and w is longest[0]
        if sort == 'front':
            shops(b, w, half, wall, detail, seed + w.x * 0.37, spare=gap)
            n = max(1, round(length / (2.0 if kind in ('arch', 'archdark', 'tall') else 2.35)))
            wide = min({'white': 1.45, 'tibet': 1.2, 'newar': 1.05, 'tall': 0.85, 'arch': 0.95, 'archdark': 0.85}.get(kind, 1.1), length / n * 0.62)
            for f in range(1, floors):
                y = GROUND + (f - 1) * STOREY
                hung = main and 'balcony' in extras and f == 1 + int(chance(seed, 2) * (floors - 1)) and gap > 1.1 and length > 3.4
                if hung:
                    balcony(b, w, half - 0.1, y + 0.12, detail, seed)
                elif detail < 2:  # a band, or a narrow skirt of tiles, between the floors
                    if chance(seed, f, 8) < 0.4 and gap > 0.8:
                        b.face('tiles', [w.at(-half, y - 0.02, 0.62), w.at(half, y - 0.02, 0.62), w.at(half, y + 0.42, 0.02), w.at(-half, y + 0.42, 0.02)], '#cf8f74', uv=[(0, 0), (length / 2, 0), (length / 2, 0.4), (0, 0.4)])
                        w.box(b, 'wood', 0, y - 0.05, 0.58, length, 0.08, 0.07, TIMBER_DARK)
                        b.face('wood', [w.at(half, y - 0.03, 0.6), w.at(-half, y - 0.03, 0.6), w.at(-half, y - 0.03, 0), w.at(half, y - 0.03, 0)], TIMBER_DARK)
                    else:
                        w.box(b, 'render' if mat == R else 'brick', 0, y + 0.13, 0.07, length + 0.1, 0.18, 0.15, '#e6ddcb' if mat == R else '#e9c0a8', skip=('back',))
                for i in range(n):
                    u = -half + (i + 0.5) * length / n
                    tall = 1.9 if hung and i % 2 == 0 else 1.45 if kind != 'arch' else 1.65
                    window(b, w, u, y + (0.42 if tall > 1.8 else 0.8), wide, tall, kind, detail, chance(seed, f, i))
            if main and detail == 0 and floors > 2:  # a cloth banner, a lamp, an air conditioner
                u = -half + 0.35
                w.box(b, 'cloth', u, GROUND + 1.6, 0.3, 0.02, 1.7, 0.5, CLOTHS[int(chance(seed, 12) * 8)])
            top_ = top
        else:
            n = int(length / 3.6)
            for f in range(floors):
                y = 0.9 if f == 0 else GROUND + (f - 1) * STOREY + 0.85
                for i in range(n):
                    if chance(seed, f, i + w.x) < 0.75:
                        window(b, w, -half + (i + 0.5) * length / n, y, 1.0, 1.25, 'white' if kind == 'white' else 'plain', max(1, detail), 1)
            top_ = 'sheet' if top == 'sheet' else 'rail' if top == 'rail' and gap < 6 else 'party' if top == 'gable' else 'side'
        roofed(b, w, half, height, wall, top_, detail, seed)
    y = base + height
    cap(b, 'concrete', ring, y + 0.04, ('#857c70', '#7a756d', '#8f8272', '#74706a')[int(chance(seed, 21) * 4)])
    furnish(b, ring, y + 0.05, spec, spots, centre, detail, seed)


def furnish(b, ring, y, spec, spots, centre, detail, seed):
    """What stands on the roof terraces."""
    floors, mat, tint, kind, top, extras = spec
    if top == 'gable':
        return
    cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    to = (centre[0] - cx, centre[1] - cz)
    n = math.hypot(*to)
    to = (to[0] / n, to[1] / n)
    side = (-to[1], to[0])
    # Room on the roof, seen from above: how far it goes each way.
    def reach(d, sign):
        far = 0.0
        while far < 14 and inside((cx + d[0] * sign * (far + 0.3), cz + d[1] * sign * (far + 0.3)), ring):
            far += 0.3
        return far
    ahead, behind, left, right = reach(to, 1), reach(to, -1), reach(side, -1), reach(side, 1)
    at = lambda f, s: (cx + to[0] * f + side[0] * s, y, cz + to[1] * f + side[1] * s)
    ok = lambda p, m=0.7: all(inside((p[0] + a * m, p[2] + c * m), ring) for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    yaw = math.atan2(to[0], to[1])
    if top == 'sheet' or 'sheet' in extras:  # corrugated sheets over all or half of it
        w = Spot(cx, cz, yaw, 0)
        d0, d1 = (-behind, ahead + 0.3) if top == 'sheet' else (-behind, 0.0)
        lift = 0.45 if top == 'sheet' else 2.3
        colour = SHEETS[int(chance(seed, 14) * 5)]
        m = max(2, int((left + right) / (0.8, 1.6, 3.2)[detail]))
        for i in range(m):
            a, c = -left + (left + right) * i / m, -left + (left + right) * (i + 1) / m
            k = 0.66 + 0.5 * chance(seed, i, 15)
            q = [w.at(a, y + lift, d1), w.at(c, y + lift, d1), w.at(c, y + lift + 0.7, d0), w.at(a, y + lift + 0.7, d0)]
            b.face('metal', q, colour, shade=[k] * 4)
            b.face('metal', q[::-1], '#6b6660')
        if top != 'sheet' and detail < 2:
            for a in (-left + 0.2, right - 0.2):
                for d in (d0 + 0.3, d1 - 0.2):
                    p = w.at(a, y, d)
                    b.box('metal', (p[0], p[1] + 1.15, p[2]), (0.09, 2.3, 0.09), '#77736a')
    elif behind > 2.2 and left + right > 4 and detail < 2 or (behind > 2.2 and left + right > 4 and floors < 4):
        # The stair room at the back, with a lean-to roof.
        s = (chance(seed, 16) - 0.5) * (left + right - 3.4) * 0.8 + (right - left) / 2
        p = at(-behind + 1.7, s)
        if ok(p, 1.0):
            w = Spot(p[0], p[2], yaw, p[1])
            w.box(b, mat, 0, 1.15, 0, 3.0, 2.3, 2.6, tint, skip=('bottom', 'top'))
            window(b, w.turned(0), 0.6, 0.8, 0.9, 1.0, 'plain', max(1, detail), 1) if False else None
            picture(b, Spot(*[w.at(0, 0, 1.3)[i] for i in (0, 2)], yaw, p[1]), -1.1, -0.2, 0.02, 1.95, 0.03, 'window', 0)
            colour = SHEETS[int(chance(seed, 17) * 5)]
            b.face('metal', [w.at(-1.8, 2.25, 1.8), w.at(1.8, 2.25, 1.8), w.at(1.8, 2.8, -1.6), w.at(-1.8, 2.8, -1.6)], colour)
            b.face('metal', [w.at(1.8, 2.24, 1.8), w.at(-1.8, 2.24, 1.8), w.at(-1.8, 2.79, -1.6), w.at(1.8, 2.79, -1.6)], '#5e5a54')
    if detail == 2:
        return
    edge = ahead - (2.6 if top in ('pent', 'dormers', 'pentwheels') else 1.5)
    if 'cafe' in extras and edge > -behind + 2:
        i = 0
        s = -left + 1.5
        while s < right - 1.2:
            for row in (0, 1):
                p = at(edge - row * 2.9, s + row * 0.8)
                if ok(p, 1.1) and chance(seed, i, 18) < 0.8:
                    parasol(b, p, detail, i + int(seed * 10))
                i += 1
            s += 2.9
        if detail == 0:
            for k in range(6):  # pots along the edge
                p = at(edge + 1.0, -left + 0.8 + (left + right - 1.6) * k / 5)
                if ok(p, 0.3):
                    b.tube('brick', p, 0.16, 0.22, 0.32, 6, '#e09a78')
                    b.blob('foliage', (p[0], p[1] + 0.55, p[2]), 0.32, ('#44702e', '#5a8038', '#38622c')[k % 3], seed=k)
    if 'tank' in extras:
        for k in range(1 + int(chance(seed, 19) * 2)):
            p = at(-behind + 1.0 + k * 0.1, right - 1.0 - k * 1.4)
            if ok(p, 0.5):
                tank(b, p, detail, seed + k)
    if chance(seed, 20) < 0.55:  # a pole with flags to the corners
        p = at(0, 0)
        b.tube('wood', p, 0.05, 0.04, 3.6, 4, '#7a5a40')
        for s in (-left + 0.4, right - 0.4):
            q = at(ahead - 0.4, s)
            bunting(b, (p[0], p[1] + 3.5, p[2]), (q[0], q[1] + 1.1, q[2]), detail, int(seed * 7))


# ---- the monasteries --------------------------------------------------------------------------------------

def gilt_roof(b, s, hw, hd, y, iw, idp, rise, detail, tone='#c99a34'):
    """A roof of gilt sheets with turned-up corners."""
    for k in range(4):
        t = s.turned(k)
        half, out, top, back = (hw, hd, iw, idp) if k % 2 == 0 else (hd, hw, idp, iw)
        n = max(2, int(half * 2 / 0.9)) if detail == 0 else 1
        lift = lambda u: 0.35 * (abs(u) / half) ** 4
        for i in range(n):
            a, c = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
            m = 0.55
            mid = lambda q: (q * (top + (half - top) * 0.42), y + rise * m, back + (out - back) * 0.42)
            k2 = 0.85 + 0.25 * chance(i, k, y)
            b.face('gilt', [t.at(a * half, y + lift(a * half), out), t.at(c * half, y + lift(c * half), out), t.at(*mid(c)), t.at(*mid(a))], tone, shade=[k2] * 4)
            b.face('gilt', [t.at(*mid(a)), t.at(*mid(c)), t.at(c * top, y + rise, back), t.at(a * top, y + rise, back)], tone, shade=[k2 * 1.05] * 4)
            b.face('paint', [t.at(c * half, y + lift(c * half) - 0.02, out), t.at(a * half, y + lift(a * half) - 0.02, out), t.at(a * top, y - 0.02, back), t.at(c * top, y - 0.02, back)], '#7a2c22')
            if detail < 2:
                b.face('gilt', [t.at(a * half, y + lift(a * half) - 0.24, out), t.at(c * half, y + lift(c * half) - 0.24, out), t.at(c * half, y + lift(c * half) + 0.03, out), t.at(a * half, y + lift(a * half) + 0.03, out)], '#e0b548')
        if detail == 0:  # a ridge down each corner, and a dragon's tongue at its end
            beam(b, 'gilt', t.at(-half, y + 0.4, out), t.at(-(top + (half - top) * 0.42), y + rise * 0.55 + 0.05, back + (out - back) * 0.42), 0.16, '#e0b548')
            beam(b, 'gilt', t.at(-half, y + 0.38, out), t.at(-half - 0.28, y + 0.78, out + 0.28), 0.12, '#e0b548')


def ganjira(b, p, k, detail):
    """The gilt vase and drum shapes along a monastery's roof."""
    turned(b, 'gilt', p, [(q * k, h * k) for q, h in ((0.34, 0), (0.38, 0.08), (0.34, 0.16), (0.36, 0.8), (0.42, 0.9), (0.3, 1.0), (0.18, 1.12), (0.24, 1.28), (0.05, 1.5), (0.0, 1.8))], 10 if detail == 0 else 5, GILT)


def dharma(b, w, y, v, detail):
    """The wheel between two deer."""
    r = 0.72
    n = 20 if detail == 0 else 8
    for sign in (1, -1):
        q = [w.at(r * math.cos(i * math.tau / n), y + 1.0 + r * math.sin(i * math.tau / n), v + 0.06 * sign) for i in range(n)]
        b.face('gilt', q if sign > 0 else q[::-1], GILT)
        if detail == 0:
            q = [w.at(0.46 * math.cos(i * math.tau / 16), y + 1.0 + 0.46 * math.sin(i * math.tau / 16), v + 0.075 * sign) for i in range(16)]
            b.face('gilt', q if sign > 0 else q[::-1], DARK_GILT)
            for i in range(8):
                a = i * math.tau / 8
                beam(b, 'gilt', w.at(0.12 * math.cos(a), y + 1.0 + 0.12 * math.sin(a), v + 0.09 * sign), w.at(0.6 * math.cos(a), y + 1.0 + 0.6 * math.sin(a), v + 0.09 * sign), 0.07, '#e8c25a')
    turned(b, 'gilt', w.at(0, y, v), [(0.42, 0), (0.45, 0.1), (0.18, 0.2), (0.16, 0.36)], 8 if detail == 0 else 4, DARK_GILT)
    for side in (-1, 1):
        o = side * 1.25
        # A deer lying down, its head raised towards the wheel.
        tone = '#d2a23c'
        ball(b, 'gilt', w.at(o, y + 0.36, v), (0.52, 0.24, 0.2), tone, w.yaw, max(detail, 0))
        ball(b, 'gilt', w.at(o - side * 0.5, y + 1.06, v), (0.2, 0.1, 0.09), tone, w.yaw, max(detail, 1))
        limb(b, 'gilt', w.at(o - side * 0.34, y + 0.4, v), w.at(o - side * 0.44, y + 1.04, v), 0.15, 0.08, tone)
        if detail == 0:
            for c in (-1, 1):
                limb(b, 'gilt', w.at(o - side * 0.4, y + 1.1, v + c * 0.05), w.at(o - side * 0.3, y + 1.3, v + c * 0.14), 0.04, 0.01, tone, 4)
                limb(b, 'gilt', w.at(o - side * 0.3, y + 0.24, v + c * 0.14), w.at(o - side * 0.72, y + 0.17, v + c * 0.13), 0.07, 0.04, tone, 5)
                limb(b, 'gilt', w.at(o + side * 0.3, y + 0.28, v + c * 0.16), w.at(o - side * 0.1, y + 0.17, v + c * 0.2), 0.1, 0.05, tone, 5)
        w.box(b, 'gilt', o, y + 0.06, v, 1.0, 0.14, 0.4, DARK_GILT)


def bands(b, w, half, y, out, detail, frieze=True):
    """The painted beam ends and the maroon frieze with its gilt emblems under a monastery's roof."""
    n = max(1, round(half * 2 / 5.0))
    w.box(b, 'paint', 0, y + 0.2, out / 2, half * 2, 0.4, out, '#6e2a24', skip=('back',))
    for i in range(n):
        picture(b, w, -half + half * 2 * i / n, -half + half * 2 * (i + 1) / n, y + 0.02, y + 0.42, out + 0.01, 'cornice')
    if not frieze:
        return
    w.box(b, 'render', 0, y + 0.85, out / 2, half * 2, 0.9, out, '#6b2b2a', skip=('back',))
    w.box(b, 'gilt', 0, y + 0.46, out + 0.06, half * 2 + 0.1, 0.12, 0.2, '#cfa040', skip=('back',))
    w.box(b, 'render', 0, y + 1.34, out / 2, half * 2 + 0.1, 0.12, out + 0.12, '#e8dfcd', skip=('back',))
    if detail < 2:
        m = max(1, round(half * 2 / 1.35))
        for i in range(m):
            u = -half + (i + 0.5) * half * 2 / m
            picture(b, w, u - 0.27, u + 0.27, y + 0.6, y + 1.14, out + 0.02, 'roundel', i % 8)


def pillar(b, w, u, y, v, h, detail):
    """A maroon fluted pillar with painted bracket arms."""
    w.box(b, 'stone', u, y + 0.08, v, 0.62, 0.16, 0.62, '#b9ada2')
    w.box(b, 'wood', u, y + h * 0.4, v, 0.42, h * 0.72, 0.42, '#8c3a34', skip=('top', 'bottom'))
    if detail == 0:
        for side in (-1, 1):
            w.box(b, 'wood', u + side * 0.13, y + h * 0.4, v + 0.215, 0.07, h * 0.7, 0.03, '#5f2320', skip=('back', 'top', 'bottom'))
        w.box(b, 'paint', u, y + h * 0.8, v, 0.5, 0.1, 0.5, '#d9b04a')
        w.box(b, 'paint', u, y + h * 0.86, v, 0.6, 0.12, 0.5, '#2f6f8a')
    w.box(b, 'wood', u, y + h * 0.95, v, 1.4, h * 0.1, 0.44, '#7a2c22')
    if detail == 0:
        picture(b, w, u - 0.7, u + 0.7, y + h * 0.9, y + h, v + 0.225, 'cornice')


def guru(b, hard, data, ring, ground, detail):
    """Guru Lhakhang: yellow walls, a pillared porch with a painted gallery over it, the great prayer wheel in
    its room on the left, gilt eaves, wheel and deer, a gilt roof behind, and the big bell before it."""
    fronts = [(w, n) for w, n in edges_of(ring, ground)]
    front, length = max(fronts, key=lambda f: f[0].v[1] * f[1])
    s = Spot(front.x, front.z, front.yaw, front.base)
    half, deep = length / 2, 7.6
    set_ = -2.5  # the body stands back; steps, porch and bell are before it
    y0 = 0.62
    # body
    top = 8.9
    s.box(b, 'render', 0, top / 2 - 0.2, (set_ - deep) / 2, half * 2, top + 0.4, deep + set_, GOLD, skip=('bottom', 'top'))
    if hard is not None:
        s.box(hard, 'collision', 0, 3.6, (set_ - deep) / 2, half * 2, 7.6, deep + set_)
    cap(b, 'concrete', [tuple(s.at(u, 0, v)[i] for i in (0, 2)) for u, v in ((-half, set_), (half, set_), (half, -deep), (-half, -deep))], s.base + top, '#857c70')
    pu0, pu1 = -half + 2.4, half - 3.9  # the porch
    pm, ph = (pu0 + pu1) / 2, (pu1 - pu0) / 2
    for i in range(3):  # red granite steps the whole width of the porch
        d = 0.42 * (2 - i)
        s.box(b, 'stone', pm, y0 * (i + 0.5) / 3 - 0.06, (set_ + d) / 2 - 0.3, ph * 2 + 0.9 + d, y0 / 3 + 0.12, -set_ + d - 0.6, '#b5685a', skip=('bottom',) if i < 2 else ('bottom',))
    if hard is not None:
        q0, q1 = pu0 - 0.4, pu1 + 0.4
        hard.face('collision', [s.at(q0, -0.05, 0.6), s.at(q1, -0.05, 0.6), s.at(q1, y0, -0.35), s.at(q0, y0, -0.35)])
        hard.face('collision', [s.at(q0, y0, -0.35), s.at(q1, y0, -0.35), s.at(q1, y0, set_), s.at(q0, y0, set_)])
    p = Spot(*[s.at(pm, 0, 0)[i] for i in (0, 2)], s.yaw, s.base)
    v = -0.75
    for i in range(4):
        u = -ph + 0.3 + (ph * 2 - 0.6) * i / 3
        pillar(b, p, u, y0, v, 2.9, detail)
        if hard is not None:
            p.box(hard, 'collision', u, 1.8, v, 0.42, 2.6, 0.42)
    # scalloped painted beam between them
    m = 24 if detail == 0 else 3
    for i in range(m):
        t0, t1 = -ph + ph * 2 * i / m, -ph + ph * 2 * (i + 1) / m
        drop = lambda u: 0.12 + 0.42 * abs(math.cos(((u + ph) / (ph * 2)) * 3 * math.pi)) ** 2.5
        q = [p.at(t0, y0 + 3.0 - drop(t0), v + 0.24), p.at(t1, y0 + 3.0 - drop(t1), v + 0.24), p.at(t1, y0 + 3.05, v + 0.24), p.at(t0, y0 + 3.05, v + 0.24)]
        b.face('paint', q, ('#c9d8d6', '#7fa8b0', '#d8b878', '#b8685a')[i % 4] if detail == 0 else '#9ab0ac')
    g = Spot(*[s.at(pm, 0, set_)[i] for i in (0, 2)], s.yaw, s.base)
    bands(b, g, ph + 0.35, y0 + 3.0, -set_ - 0.4, detail)
    b.face('paint', [g.at(ph + 0.3, y0 + 3.02, -set_ - 0.4), g.at(-ph - 0.3, y0 + 3.02, -set_ - 0.4), g.at(-ph - 0.3, y0 + 3.02, 0), g.at(ph + 0.3, y0 + 3.02, 0)], '#275a5a')
    b.face('stone', [g.at(-ph - 0.3, y0 + 3.9, -set_ - 0.45), g.at(ph + 0.3, y0 + 3.9, -set_ - 0.45), g.at(ph + 0.3, y0 + 3.9, 0), g.at(-ph - 0.3, y0 + 3.9, 0)], '#a7705f')
    # inside the porch: the painted wall, the doorway, and on the left the great prayer wheel
    picture(b, g, -ph + 2.7, ph, y0, y0 + 2.9, 0.04, 'mural', 2, colour='#a8a29c')
    g.box(b, 'wood', ph * 0.42, y0 + 1.2, 0.08, 2.0, 2.4, 0.12, '#8c2f28', skip=('back',))
    g.box(b, 'dark', ph * 0.42, y0 + 1.1, 0.15, 1.5, 2.1, 0.02, '#1a1210', skip=('back',))
    g.box(b, 'dark', -ph + 1.25, y0 + 1.4, 0.03, 2.4, 2.8, 0.04, '#1a1210', skip=('back',))
    wx = -ph + 1.2
    if detail < 2:
        turned(b, 'paint', g.at(wx, y0 + 0.25, 0.95), [(0.25, 0), (0.8, 0.1), (0.8, 2.2), (0.25, 2.35)], 16 if detail == 0 else 8, '#a3282a')
        rings = 16 if detail == 0 else 8
        for k in range(3):
            for i in range(rings):
                a0, a1 = -i * math.tau / rings, -(i + 1) * math.tau / rings
                h = y0 + 0.5 + k * 0.66
                pt = lambda a, hh: g.at(wx + 0.815 * math.cos(-a), hh, 0.95 + 0.815 * math.sin(-a))
                (u0, v0), _, (u1, v1), _ = art('mantra')
                b.face('boudhaart', [pt(a1, h), pt(a0, h), pt(a0, h + 0.46), pt(a1, h + 0.46)], '#ffffff', uv=[(u0 + (u1 - u0) * (i + j) / rings, vv) for j, vv in ((1, v0), (0, v0), (0, v1), (1, v1))])
        if hard is not None:
            g.box(hard, 'collision', wx, y0 + 1.2, 0.95, 1.4, 2.4, 1.4)
    # the gallery over the porch: a wide painted recess between curtained pillars
    gy = y0 + 4.4
    picture(b, g, -ph + 0.6, ph - 0.6, gy - 0.4, gy + 2.6, 0.03, 'mural', colour='#a09a94')
    for side in (-1, 1):
        g.box(b, 'wood', side * (ph - 0.35), gy + 1.1, 0.2, 0.5, 3.0, 0.4, '#8c3a34', skip=('back',))
        if detail == 0:
            picture(b, g, side * (ph - 0.35) - 0.25, side * (ph - 0.35) + 0.25, gy + 1.7, gy + 2.5, 0.41, 'roundel', 3)
    if detail < 2:
        for i in range(m):
            t0, t1 = -ph + 0.6 + (ph * 2 - 1.2) * i / m, -ph + 0.6 + (ph * 2 - 1.2) * (i + 1) / m
            drop = lambda u: 0.15 + 0.9 * (abs(u) / ph) ** 3
            b.face('paint', [g.at(t0, gy + 2.65 - drop(t0), 0.3), g.at(t1, gy + 2.65 - drop(t1), 0.3), g.at(t1, gy + 2.7, 0.3), g.at(t0, gy + 2.7, 0.3)], ('#2f5f6a', '#8a3a34', '#3f7a5a', '#b8853a')[i % 4])
        rails(b, g, -ph - 0.2, ph + 0.2, y0 + 4.34, -set_ - 0.5, 0.45, detail, '#a8862f')
    # windows either side, in two floors
    f = Spot(*[s.at(0, 0, set_)[i] for i in (0, 2)], s.yaw, s.base)
    for u in (-half + 1.15, half - 1.9):
        for y, h in ((1.15, 1.35), (4.4, 1.6), (6.75, 0.95)):
            window(b, f, u, y, 1.15, h, 'tibet', detail)
    for k in (1, 3):  # the sides
        t = Spot(*[s.at(half if k == 1 else -half, 0, (set_ - deep) / 2)[i] for i in (0, 2)], s.yaw + k * math.pi / 2, s.base)
        for y in (1.2, 4.4):
            window(b, t, 0, y, 1.1, 1.4, 'tibet', max(1, detail))
    # the great eave of gilt sheets, the maroon parapet with drums at its corners, the wheel and the deer
    f.box(b, 'paint', 0, 8.25, 0.85, ph * 2 + 1.4, 0.16, 1.9, '#275a5a')
    f.box(b, 'gilt', 0, 8.4, 0.95, ph * 2 + 1.6, 0.2, 2.1, '#d9ae45')
    if detail == 0:
        n = int((ph * 2 + 1.6) / 0.3)
        for i in range(n):
            u = -ph - 0.8 + (i + 0.5) * (ph * 2 + 1.6) / n
            b.face('gilt', [f.at(u - 0.15, 8.32, 2.02), f.at(u, 8.1, 2.02), f.at(u + 0.15, 8.32, 2.02)], '#e8c25a')
    for side in (-1, 1):
        q = side * (half - (half - ph) / 2 + (0.0 if side < 0 else 0.3))
        f.box(b, 'gilt', side * (half - 0.9), 8.1, 0.35, 2.0, 0.16, 0.9, '#d9ae45')
    for k, (hw, out) in enumerate(((half, 0), (deep / 2 + set_ / 2, half), (half, 0), (deep / 2 + set_ / 2, half))):
        t = Spot(*[s.at(0, 0, set_)[i] for i in (0, 2)], s.yaw, s.base) if k == 0 else Spot(*[s.at((half if k == 1 else -half) if k % 2 else 0, 0, (set_ - deep) / 2 if k % 2 else -deep)[i] for i in (0, 2)], s.yaw + k * math.pi / 2, s.base)
        bands(b, t, hw, 8.5, 0.2, max(detail, 1) if k else detail)
    for a, c in ((-1, 0), (1, 0), (-1, 1), (1, 1)):
        ganjira(b, s.at(a * (half - 0.45), 9.85, set_ - 0.4 if c == 0 else -deep + 0.4), 0.95, detail)
    dharma(b, f, 8.5, 1.3, detail)
    # the raised hall behind with its gilt roof
    c = Spot(*[s.at(0, 0, -deep - 4.6)[i] for i in (0, 2)], s.yaw, s.base)
    c.box(b, 'render', 0, 5.4, 0, 12.0, 11.6, 9.6, GOLD, skip=('bottom', 'top'))
    if hard is not None:
        c.box(hard, 'collision', 0, 3.6, 0, 12.0, 7.6, 9.6)
    for k in range(4):
        t = c.turned(k)
        hw, out = (6.0, 4.8) if k % 2 == 0 else (4.8, 6.0)
        e = Spot(*[t.at(0, 0, out)[i] for i in (0, 2)], t.yaw, t.base)
        bands(b, e, hw, 9.9, 0.2, max(1, detail))
        if k:
            for y in (1.2, 4.2, 7.2):
                for i in range(3):
                    window(b, e, (i - 1) * hw * 0.62, y, 1.15, 1.45, 'tibet', max(1, detail))
    gilt_roof(b, c, 7.1, 5.9, 11.4, 3.0, 2.0, 1.6, detail)
    c.box(b, 'render', 0, 13.4, 0, 5.6, 1.2, 3.6, '#8c3a34', skip=('bottom', 'top'))
    gilt_roof(b, c, 4.0, 3.0, 13.9, 0.9, 0.15, 1.5, detail)
    for u in (-0.9, 0, 0.9):
        ganjira(b, c.at(u, 15.35, 0), 0.75 if u == 0 else 0.45, detail)
    # the bell in its gilt arch, on a red granite stand
    d = Spot(*[s.at(half - 2.15, 0, -1.15)[i] for i in (0, 2)], s.yaw, s.base)
    d.box(b, 'stone', 0, 0.38, 0, 3.7, 0.95, 1.9, '#8c4038', skip=('bottom',))
    d.box(b, 'stone', 0, 0.88, 0, 3.9, 0.08, 2.1, '#a8584c')
    if hard is not None:
        d.box(hard, 'collision', 0, 1.0, 0, 3.7, 2.2, 1.9)
    for side in (-1, 1):
        d.box(b, 'gilt', side * 1.45, 2.4, 0.1, 0.42, 3.0, 0.42, '#d8a93c', skip=('bottom',))
        if detail == 0:
            for i in range(4):
                turned(b, 'gilt', d.at(side * 1.45, 1.2 + i * 0.7, 0.32), [(0.13, 0), (0.09, 0.07), (0.0, 0.1)], 6, '#e8c25a')
    n = 14 if detail == 0 else 6
    for i in range(n):
        a0, a1 = i * math.pi / n, (i + 1) * math.pi / n
        r0, r1 = 1.24, 1.72
        pt = lambda r, a, vv: d.at(r * math.cos(a), 3.85 + r * 0.72 * math.sin(a), vv)
        for vv, sign in ((0.31, 1), (-0.11, -1)):
            q = [pt(r1, a0, vv), pt(r1, a1, vv), pt(r0, a1, vv), pt(r0, a0, vv)]
            b.face('gilt', q if sign > 0 else q[::-1], '#d8a93c' if i % 2 else '#cc9c30')
        b.face('gilt', [pt(r1, a0, 0.31), pt(r1, a0, -0.11), pt(r1, a1, -0.11), pt(r1, a1, 0.31)], '#e2b84e')
        b.face('gilt', [pt(r0, a0, -0.11), pt(r0, a0, 0.31), pt(r0, a1, 0.31), pt(r0, a1, -0.11)], '#a8822c')
    turned(b, 'metal', d.at(0, 2.05, 0.1), [(0.92, 0), (0.94, 0.06), (0.8, 0.22), (0.72, 0.6), (0.68, 1.2), (0.6, 1.55), (0.36, 1.75), (0.14, 1.82), (0.16, 2.0), (0.0, 2.1)], 32 if detail == 0 else 8, '#6b6656')
    beam(b, 'metal', d.at(0, 1.4, 0.1), d.at(0, 2.2, 0.1), 0.1, '#5d4a34')


def gompa(b, hard, ring, others, centre, roads, ground, detail, storeys, seed, crown=True, porch=False):
    """A golden monastery: painted windows, maroon frieze with emblems, gilt roofs."""
    height = 3.4 + (storeys - 1) * 3.0
    base = min(ground(*p) for p in ring)
    for w, length, sort, gap in faces_of(ring, others, centre, roads, ground):
        half = length / 2
        b.face('render', [w.at(-half, -0.4, 0), w.at(half, -0.4, 0), w.at(half, 3.2 if porch else height, 0), w.at(-half, 3.2 if porch else height, 0)], '#8f3a2c' if porch else GOLD)
        if porch:
            b.face('render', [w.at(-half, 3.2, 0), w.at(half, 3.2, 0), w.at(half, height, 0), w.at(-half, height, 0)], GOLD)
        if hard is not None and sort != 'party':
            hard.face('collision', [w.at(-half, -0.4, 0), w.at(half, -0.4, 0), w.at(half, 7, 0), w.at(-half, 7, 0)])
        if sort == 'party':
            continue
        n = max(1, round(length / 2.7))
        for f in range(storeys):
            y = 1.0 if f == 0 else 3.4 + (f - 1) * 3.0 + 0.75
            for i in range(n):
                u = -half + (i + 0.5) * length / n
                if f == 0 and sort == 'front' and i == n // 2:
                    w.box(b, 'wood', u, 1.45, 0.1, 2.2, 2.9, 0.2, '#8c2f28', skip=('back', 'bottom'))
                    w.box(b, 'dark', u, 1.3, 0.21, 1.6, 2.4, 0.02, '#17100e', skip=('back',))
                    picture(b, w, u - 1.3, u + 1.3, 2.75, 3.2, 0.24, 'cornice')
                else:
                    window(b, w, u, y, 1.25, 1.5, 'tibet', detail if sort == 'front' else max(1, detail))
            if f:
                w.box(b, 'render', 0, y - 0.68, 0.06, length, 0.14, 0.14, '#e8d9b0', skip=('back',))
        bands(b, w, half, height, 0.22, detail)
        if sort == 'front' and crown:
            dharma(b, w, height + 1.4, -0.5, detail)
    cap(b, 'concrete', ring, base + height + 0.05, '#a8784a')
    ring_ = [tuple(p) for p in ring]
    cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
    (ax, az), (bx, bz), (dx, dz) = ring_[0], ring_[1], ring_[2]
    s = Spot(cx, cz, math.atan2(-(bz - az), bx - ax), base)
    hw, hd = math.dist(ring_[0], ring_[1]) / 2, math.dist(ring_[1], ring_[2]) / 2
    if crown:
        y = height
        s.box(b, 'render', 0, y + 1.5, 0, hw * 1.2, 3.0, hd * 1.2, '#b8402f', skip=('bottom', 'top'))
        gilt_roof(b, s, hw * 0.82, hd * 0.82, y + 2.8, hw * 0.4, hd * 0.4, 1.3, detail)
        s.box(b, 'render', 0, y + 4.6, 0, hw * 0.72, 1.3, hd * 0.72, '#b8402f', skip=('bottom', 'top'))
        gilt_roof(b, s, hw * 0.54, hd * 0.54, y + 5.1, 0.35, 0.35, 1.6, detail)
        ganjira(b, s.at(0, y + 6.6, 0), 0.9, detail)
    else:
        gilt_roof(b, s, hw + 0.5, hd + 0.5, height + 1.45, max(0.4, hw - hd), 0.3, 1.5, detail, '#cfa22e')
    for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        if crown:
            ganjira(b, s.at(a * (hw - 0.6), height + 1.4, c * (hd - 0.6)), 0.8, detail)


def road_gate(b, hard, ground, detail):
    """The painted gate at the main road: maroon piers with the eight lucky signs in relief, a cusped arch
    under clouds and dragons, a tiled head with wheel and deer."""
    x, z = -317.15, -3396.6
    yaw = math.atan2(-9.5, 31.7)  # along the lane, facing the main road
    s = Spot(x, z, math.pi + yaw, ground(x, z) - 0.1)
    s = s.turned(2) if s.v[1] < 0 else s
    way, pier, deep, spring, top = 2.62, 1.05, 1.1, 3.0, 6.1
    for side in (-1, 1):
        u = side * (way + pier / 2)
        s.box(b, 'render', u, top / 2, 0, pier, top, deep, '#7d2d2b', skip=('bottom', 'top'))
        s.box(b, 'stone', u, 0.3, 0, pier + 0.2, 0.6, deep + 0.2, '#b9ada2', skip=('bottom',))
        if hard is not None:
            s.box(hard, 'collision', u, top / 2, 0, pier, top, deep)
        for face in (0, 2):
            t = s.turned(face)
            q = u if face == 0 else -u
            for e in (-pier / 2 + 0.06, pier / 2 - 0.06):
                t.box(b, 'gilt', q + e, top / 2, deep / 2 + 0.03, 0.1, top, 0.06, '#c99a34', skip=('back', 'top', 'bottom'))
            if detail < 2:
                for i in range(4):
                    y = 0.95 + i * 1.22
                    picture(b, t, q - 0.4, q + 0.4, y, y + 0.95, deep / 2 + 0.03, 'roundel', (i + (4 if side > 0 else 0)) % 8)
    # the arch: a cusp in the middle, painted clouds between it and the beam
    n = (24, 10, 6)[detail]
    def low(u):
        t = min(1.0, abs(u) / way)
        return spring + 1.75 * math.sqrt(max(0, 1 - t ** 2.4)) + 0.5 * max(0, 1 - t * 4) ** 1.5
    (a0, c0), _, (a1, c1), _ = art('clouds')
    for i in range(n):
        u0, u1 = -way + 2 * way * i / n, -way + 2 * way * (i + 1) / n
        for face in (0, 2):
            t = s.turned(face)
            f = 1 if face == 0 else -1
            p0, p1 = (u0, u1) if f > 0 else (-u1, -u0)
            put = lambda u, y: (a0 + (a1 - a0) * (u + way) / (2 * way), c0 + (c1 - c0) * (y - spring) / (top - spring))
            b.face('boudhaart', [t.at(p0, low(p0), deep / 2), t.at(p1, low(p1), deep / 2), t.at(p1, top, deep / 2), t.at(p0, top, deep / 2)], '#ffffff', uv=[put(p0, low(p0)), put(p1, low(p1)), put(p1, top), put(p0, top)])
            if detail < 2:
                beam(b, 'gilt', t.at(p0, low(p0), deep / 2 + 0.04), t.at(p1, low(p1), deep / 2 + 0.04), 0.12, '#d9ae45')
        b.face('render', [s.at(u0, low(u0), deep / 2), s.at(u0, low(u0), -deep / 2), s.at(u1, low(u1), -deep / 2), s.at(u1, low(u1), deep / 2)], '#8a4a40')
    for face in (0, 2):
        t = Spot(*[s.turned(face).at(0, 0, deep / 2)[i] for i in (0, 2)], s.yaw + face * math.pi / 2, s.base)
        bands(b, t, way + pier + 0.1, top, 0.25, detail)
        m = 1 if detail else 8
        e = way + pier + 0.7
        for i in range(m):
            p, q = -e + 2 * e * i / m, -e + 2 * e * (i + 1) / m
            b.face('gilt', [t.at(p, top + 1.35, 0.85), t.at(q, top + 1.35, 0.85), t.at(q * 0.86, top + 2.25, -deep / 2), t.at(p * 0.86, top + 2.25, -deep / 2)], '#c99a34', shade=[0.85 + 0.25 * chance(i, face)] * 4)
        t.box(b, 'gilt', 0, top + 1.3, 0.83, e * 2, 0.14, 0.08, '#e0b548')
        b.face('paint', [t.at(e, top + 1.34, 0.85), t.at(-e, top + 1.34, 0.85), t.at(-e, top + 1.34, -deep / 2), t.at(e, top + 1.34, -deep / 2)], '#275a5a')
    for side in (-1, 1):
        q = [s.at(side * (way + pier + 0.7), top + 1.35, deep / 2 + 0.85), s.at(side * (way + pier + 0.7), top + 1.35, -deep / 2 - 0.85), s.at(side * (way + pier + 0.7) * 0.86, top + 2.25, 0)]
        b.face('gilt', q if side > 0 else q[::-1], '#c99a34')
        ganjira(b, s.at(side * (way + pier - 0.4), top + 2.2, 0), 0.6, detail)
    dharma(b, s, top + 2.2, 0, detail)


# ---- the ring itself ------------------------------------------------------------------------------------------

def path_ring(data):
    """The ground of the whole ring: from under the stupa's wall out to a little under the first houses."""
    c = data['centre']
    walls = [(p, q) for ring in [*data['houses'].values(), *(r for r, _ in FILL), GOMPA] for p, q in zip(ring, [*ring[1:], ring[0]])]
    out = []
    for k in range(120):
        a = k * math.tau / 120
        d = (math.sin(a), -math.cos(a))
        far = 68.0
        for p, q in walls:
            ex, ez = q[0] - p[0], q[1] - p[1]
            n = d[0] * ez - d[1] * ex
            if abs(n) < 1e-9:
                continue
            t = ((p[0] - c[0]) * ez - (p[1] - c[1]) * ex) / n
            u = ((p[0] - c[0]) * d[1] - (p[1] - c[1]) * d[0]) / n
            if 48 < t < far - 1.2 and 0 <= u <= 1:
                far = t + 1.2
        out.append((c[0] + far * d[0], c[1] + far * d[1]))
    return out


def reach_ring(data, r=94.0):
    """Where the town puts up no poles or wires."""
    c = data['centre']
    return [(c[0] + r * math.sin(k * math.tau / 24), c[1] - r * math.cos(k * math.tau / 24)) for k in range(24)]


def outlines_of(data, world):
    """Every house by quarter, cut back to the kerbs: {quarter: {id: ring}}."""
    roads = [(a, c, h) for a, c, h in world.near((-385, -3565, -205, -3385), 5)]
    out = {}
    for q, houses in HOUSES.items():
        out[q] = {k: kerbed(data['houses'][str(k)], roads) for k in houses}
    for q, houses in behind(data).items():
        out[q].update({k: kerbed(data['houses'][str(k)], roads) for k in houses})
    out['w'].update({f'fill{i}': kerbed(ring, roads) for i, (ring, _) in enumerate(FILL)})
    return out, roads


def quarter(name, detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else None
    q = QUARTERS[name]
    data = outlines()
    centre = data['centre']
    rings, roads = outlines_of(data, world)
    guru_ring = [tuple(p) for p in data['houses'][str(GURU)]]
    hall = [tuple(p) for p in data['houses'][str(HALL)]]
    sakya = [tuple(p) for p in data['houses'][str(SAKYA)]]
    every = {k: r for houses in rings.values() for k, r in houses.items()}
    every.update(guru=guru_ring, hall=hall, gompa=GOMPA)
    more = behind(data)[q]
    for k, ring in rings[q].items():
        second = more.get(k)
        spec = FILL[int(k[4:])][1] if isinstance(k, str) else second or HOUSES[q][k]
        others = [o for m, o in every.items() if m != k]
        house(b, hard, ring, spec, others, centre, roads, ground, max(1, detail) if second else detail, chance(ring[0][0], ring[0][1]))
    others = list(every.values())
    if q == 'n':
        guru(b, hard, data, guru_ring, ground, detail)
    if q == 'w':
        gompa(b, hard, GOMPA, [o for k, o in every.items() if k != 'gompa'], centre, roads, ground, detail, 2, 0.3, crown=False, porch=True)
        gompa(b, hard, sakya, others, centre, roads, ground, detail, 4, 0.6)
    if q == 's':
        road_gate(b, hard, ground, detail)
    paving(b, q, data, roads, ground, detail)
    stalls(b, hard, q, centre, roads, every, ground, detail)
    if detail == 0 and q == 'n':
        lists['flocks'].append([-266.0, -3532.5, 6, 70])
    return b


def paving(b, q, data, roads, ground, detail):
    """Brick laid in herringbone round the ring, with a band of grey stone along the stupa's wall."""
    from boudha import place, wall_ring
    s = place(data, ground)
    wall = wall_ring(data, s)
    outer = path_ring(data)
    c = data['centre']
    mine = {'n': 0, 'e': 1, 's': 2, 'w': 3}[q]
    def ray(ring, a):
        d = (math.sin(a), -math.cos(a))
        far = 0
        for p, r in zip(ring, ring[1:] + ring[:1]):
            ex, ez = r[0] - p[0], r[1] - p[1]
            k = d[0] * ez - d[1] * ex
            if abs(k) < 1e-9:
                continue
            t = ((p[0] - c[0]) * ez - (p[1] - c[1]) * ex) / k
            u = ((p[0] - c[0]) * d[1] - (p[1] - c[1]) * d[0]) / k
            if t > 0 and -1e-6 <= u <= 1 + 1e-6:
                far = max(far, t)
        return far
    n = (60, 30, 15)[detail]
    for i in range(n):
        a0, a1 = [(-math.pi / 4 + mine * math.pi / 2) + math.pi / 2 * (i + j) / n for j in (0, 1)]
        in0, in1, out0, out1 = ray(wall, a0) - 0.3, ray(wall, a1) - 0.3, ray(outer, a0), ray(outer, a1)
        at = lambda a, r: (c[0] + r * math.sin(a), c[1] - r * math.cos(a))
        rows = [('slabs', 0.0, 3.3, '#c9c3ba')]
        m = (4, 2, 1)[detail]
        for k in range(m):
            rows.append(('herring', (k / m), ((k + 1) / m), '#e2a58c'))
        for j, (mat, r0, r1, colour) in enumerate(rows):
            if j == 0:
                w0, w1, x0, x1 = in0, in1, in0 + r1, in1 + r1
            else:
                f0, f1 = in0 + 3.3, in1 + 3.3
                w0, w1, x0, x1 = f0 + (out0 - f0) * r0, f1 + (out1 - f1) * r0, f0 + (out0 - f0) * r1, f1 + (out1 - f1) * r1
            quad = [at(a0, x0), at(a1, x1), at(a1, w1), at(a0, w0)]
            pts = [(x, ground(x, z) + 0.05, z) for x, z in quad]
            if (pts[1][0] - pts[0][0]) * (pts[2][2] - pts[0][2]) - (pts[1][2] - pts[0][2]) * (pts[2][0] - pts[0][0]) > 0:
                pts = pts[::-1]
            k = 0.84 + 0.16 * chance(i // 2, j, mine)
            b.face(mat, pts, colour, uv=[(p[0] / 1.6, -p[2] / 1.6) for p in pts], shade=[k] * 4)
    # Trodden yards and passages behind and between the houses, up to the edges of the lanes.
    step = (1.5, 2.0, 3.0)[detail]
    m = int(96 / step)
    for i in range(-m, m):
        for j in range(-m, m):
            u, v = (i + 0.5) * step, (j + 0.5) * step
            if math.hypot(u, v) > 94 or math.hypot(u, v) < 50 or mine != int(((math.atan2(u, -v) + math.pi / 4) % math.tau) / (math.pi / 2)):
                continue
            corners = [(c[0] + (i + p) * step, c[1] + (j + r) * step) for p, r in ((0, 0), (0, 1), (1, 1), (1, 0))]
            if any(seg_distance(p, a, e) < h + 0.1 for p in corners for a, e, h in roads) or (detail == 0 and all(inside(p, outer) for p in corners)):
                continue
            k = 0.7 + 0.3 * chance(i, j, 3)
            b.face('slabs', [(x, ground(x, z) + 0.03, z) for x, z in corners], '#cfc2ab', uv=[(p[0] / 1.6, -p[1] / 1.6) for p in corners], shade=[k] * 4)
    if q == 's':  # the lane in from the main road, in grey stone
        lane = [(-323.4, -3395.8), (-311.8, -3392.4), (-302.6, -3420.5), (-315.6, -3423.5)]
        carpet(b, 'slabs', lane, ground, '#bfb9b0', (1.6, 3.2, 6.4)[detail], lambda i, j: 0.8 + 0.2 * chance(i, j), lift=0.055)


def stalls(b, hard, q, centre, roads, every, ground, detail):
    """Butter lamps, the incense burner, benches and flower sellers, where the path leaves room."""
    spots = {'n': [('incense', -262.6, -3530.6), ('lamps', -272.6, -3535.2), ('flowers', -258.4, -3533.6)], 'e': [('flowers', -248.0, -3507.6)], 's': [('lamps', -302.8, -3419.0 + 0.6)], 'w': [('lamps', -356.6, -3463.4)]}[q]
    for i, (kind, x, z) in enumerate(spots):
        gap = min(seg_distance((x, z), a, c) - h for a, c, h in roads)
        if gap < 1.0 or any(inside((x, z), r) for r in every.values()):
            continue
        s = Spot(x, z, math.atan2(centre[0] - x, centre[1] - z), ground(x, z))
        if kind == 'incense':  # the great white burner, smoking with juniper
            turned(b, 'render', s.at(0, -0.1, 0), [(1.25, 0), (1.25, 0.3), (1.05, 0.36), (1.0, 1.0), (1.2, 1.4), (1.25, 1.7), (0.95, 2.0), (0.6, 2.4), (0.3, 2.7), (0.36, 2.85), (0.1, 3.1), (0, 3.4)], 16 if detail == 0 else 8, '#e6e0d4')
            for k in range(4):
                s.turned(k).box(b, 'dark', 0, 0.85, 1.02, 0.55, 0.6, 0.06, '#17120f', skip=('back',))
            if hard is not None:
                s.box(hard, 'collision', 0, 1.2, 0, 2.0, 2.4, 2.0)
        elif kind == 'lamps':
            s.box(b, 'metal', 0, 0.4, 0, 2.2, 0.8, 0.9, '#6b5a44', skip=('bottom',))
            s.box(b, 'metal', 0, 0.83, 0, 2.3, 0.05, 1.0, '#8d7a58')
            if detail == 0:
                for u in range(10):
                    for v in range(4):
                        p = s.at(-1.0 + u * 0.22, 0.86, -0.36 + v * 0.24)
                        turned(b, 'gilt', p, [(0.05, 0), (0.025, 0.05), (0.065, 0.11)], 5, '#cfa84e')
                        b.box('lamp', (p[0], p[1] + 0.15, p[2]), (0.03, 0.08, 0.03), '#ffcf7a', skip=('bottom',))
            if hard is not None:
                s.box(hard, 'collision', 0, 0.5, 0, 2.2, 1.0, 0.9)
        else:
            s.box(b, 'cloth', 0, 0.05, 0, 2.4, 0.04, 1.6, '#2d62a8', skip=('bottom',))
            if detail < 2:
                for u in range(5):
                    for v in range(3):
                        p = s.at(-0.95 + u * 0.47, 0.06, -0.5 + v * 0.5)
                        turned(b, 'metal', p, [(0.12, 0), (0.2, 0.12)], 8 if detail == 0 else 5, '#a9a7a0')
                        b.blob('foliage', (p[0], p[1] + 0.13, p[2]), 0.17, ('#e8901c', '#e2b21e', '#c83238', '#eadfe0')[(u + v) % 4], seed=u + v, squash=0.6)


def rect(name):
    data = outlines()
    q = QUARTERS[name]
    pts = [p for k in (*HOUSES[q], *behind(data)[q]) for p in data['houses'][str(k)]]
    if q == 'w':
        pts += [p for ring, _ in FILL for p in ring] + data['houses'][str(SAKYA)]
    if q == 'n':
        pts += data['houses'][str(GURU)] + data['houses'][str(HALL)]
    if q == 's':
        pts += [(-321, -3394)]
    return [min(p[0] for p in pts) - 1, min(p[1] for p in pts) - 1, max(p[0] for p in pts) + 1, max(p[1] for p in pts) + 1]


def clears(name):
    """Ground where the generated town leaves no house."""
    data = outlines()
    q = QUARTERS[name]
    grown = lambda k: moved([tuple(p) for p in data['houses'][str(k)]], 0.8)
    out = [grown(k) for k in (*HOUSES[q], *behind(data)[q])]
    if q == 'n':
        out += [grown(GURU), grown(HALL)]
    if q == 's':
        out += [grown(KIOSK)]
    if q == 'w':
        out += [moved(ring, 0.5) for ring, _ in FILL] + [GOMPA, grown(SAKYA)]
    return out
