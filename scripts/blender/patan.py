# Patan Durbar Square (पाटन दरबार क्षेत्र), raised from the map's own pieces.
#
# Measured (OpenStreetMap, mapped piece by piece): every footprint; most pieces' bases, tops, roof
# shapes, roof heights and colours, down to Krishna Mandir's single columns.
# ESTIMATED: heights the map leaves out, the carved windows, struts, finials, the stone of Krishna
# Mandir (the map gives it a much paler colour than the photos show), the Garuda pillar and the great
# bell and where they stand (references/commons/patan-durbar-*).
# NOT DONE: carving, the gilded palace doorway, the sunken fountains.
import math
import re
from common import Build, chance, clearance, inside
from parks import lathe, drape
from boudha import GILT, DARK_GILT, RED, DARK, TRIM

# The square and the palace; pieces inside it are modelled, except the shops round its edge.
BOX = (-3990, 1775, -3860, 1945)
PAVED = [(-3964, 1780), (-3906, 1780), (-3900, 1850), (-3903, 1945), (-3958, 1945), (-3964, 1870), (-3964, 1780)]
BRICK, WOOD, TILE, STONE, DARK_STONE = '#d6a08a', '#7a5238', '#bd7258', '#b4aa98', '#968873'
# A restaurant and a petrol pump the game puts at the square's south end: nothing may stand over them.
STOPS = [(-3934.0, 1924.0), (-3944.0, 1941.0)]
# Krishna Mandir stands about here.
KRISHNA = (-3929.5, 1801.0)


def rgb(colour):
    named = {'red': '#a2442f', 'brown': '#7a5136', 'white': '#e8e4da', 'grey': '#908b82', 'gray': '#908b82', 'yellow': '#a98a5c', 'black': '#2b2622'}
    c = named.get((colour or '').lower(), colour or '')
    if len(c) != 7 or c[0] != '#':
        return None
    try:
        return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))
    except ValueError:
        return None


def number(value):
    found = re.match(r'\s*(-?\d+(\.\d+)?)', str(value))
    return float(found.group(1)) if found else None


def middle(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


def signed(ring):
    return sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) / 2


def edges(ring):
    return zip(ring, ring[1:] + ring[:1])


def grown(ring, by):
    cx, cz = middle(ring)
    out = []
    for x, z in ring:
        d = math.hypot(x - cx, z - cz) or 1
        t = max(0.02, (d + by) / d)
        out.append((cx + (x - cx) * t, cz + (z - cz) * t))
    return out


def pieces(data):
    """The mapped pieces, anticlockwise and open, without outlines that their parts already fill."""
    out = []
    for item in data['patan']:
        ring = [tuple(p) for p in item['ring']][:-1]
        if len(ring) < 3 or abs(signed(ring)) < 0.02:
            continue
        if signed(ring) > 0:
            ring = ring[::-1]
        out.append({'ring': ring, 'tags': item['tags'], 'area': abs(signed(ring))})
    parts = [p for p in out if 'building:part' in p['tags']]
    def filled(p):
        within = sum(q['area'] for q in parts if q is not p and q['area'] <= p['area'] * 1.05 and inside(middle(q['ring']), p['ring']))
        return 'building:part' not in p['tags'] and within > 0.4 * p['area']
    def on_a_stop(p):
        return any(inside(s, p['ring']) or any(math.dist(s, (a[0] + (c[0] - a[0]) * t / 8, a[1] + (c[1] - a[1]) * t / 8)) < 9 for a, c in edges(p['ring']) for t in range(8)) for s in STOPS)
    return [p for p in out if not filled(p) and not on_a_stop(p)]


def look(tags, krishna, key, roof):
    """A material and tint for a mapped colour."""
    colour = rgb(tags.get(key)) or rgb(tags.get('building:colour'))
    if krishna:
        return 'stone', DARK_STONE
    if colour is None:
        return ('tiles', TILE) if roof else ('brick', BRICK)
    r, g, b = colour
    if r > 150 and g > 110 and b < 110:
        # Only roofs are gilded; a yellow plinth on the map is worn stone.
        return ('gilt', GILT) if roof else ('stone', '#a89a80')
    if r > 200 and g > 200 and b > 190:
        return 'render', '#e4e0d4'
    if r < 70 and g < 70 and b < 90:
        return ('tiles', '#4a3a34') if roof else ('wood', '#3a2a22')
    if r - b > 45 or (roof and r - b > 25 and r < 170):
        if roof:
            return 'tiles', TILE
        return ('wood', WOOD) if g > 90 and r < 160 else ('brick', BRICK)
    return 'stone', '#%02x%02x%02x' % (int(r * 0.82), int(g * 0.82), int(b * 0.82))


def walls(b, mat, ring, low, high, colour):
    for p, q in edges(ring):
        b.face(mat, [(p[0], low, p[1]), (q[0], low, q[1]), (q[0], high, q[1]), (p[0], high, p[1])], colour)


def cap(b, mat, ring, y, colour, down=False):
    cx, cz = middle(ring)
    for p, q in edges(ring):
        pts = [(cx, y, cz), (p[0], y, p[1]), (q[0], y, q[1])]
        b.face(mat, pts[::-1] if down else pts, colour)


def band(b, mat, low_ring, low, high_ring, high, colour):
    for (p, q), (r, s) in zip(edges(low_ring), edges(high_ring)):
        b.face(mat, [(p[0], low, p[1]), (q[0], low, q[1]), (s[0], high, s[1]), (r[0], high, r[1])], colour)


def roof(b, shape, mat, colour, ring, low, high, detail):
    cx, cz = middle(ring)
    rise = high - low
    size = math.sqrt(abs(signed(ring)))
    if shape == 'dome':
        rings = [6, 3, 2][detail]
        last, at = ring, low
        for i in range(1, rings + 1):
            t = i / rings * math.pi / 2
            next_ring = [(cx + (x - cx) * math.cos(t * 0.94), cz + (z - cz) * math.cos(t * 0.94)) for x, z in ring]
            band(b, mat, last, at, next_ring, low + rise * math.sin(t), colour)
            last, at = next_ring, low + rise * math.sin(t)
        cap(b, mat, last, at, colour)
    elif shape in ('pyramidal', 'gabled', 'hipped', 'skillion'):
        tiled = mat == 'tiles' and size > 4
        eave = grown(ring, min(0.8, size * 0.09)) if size > 3 else ring
        if shape == 'pyramidal':
            apex = [(cx + (x - cx) * 0.04, cz + (z - cz) * 0.04) for x, z in ring]
        else:
            # Drawn in towards a ridge along the longer side.
            longest = max(edges(ring), key=lambda e: math.dist(*e))
            u = ((longest[1][0] - longest[0][0]) / math.dist(*longest), (longest[1][1] - longest[0][1]) / math.dist(*longest))
            apex = []
            for x, z in ring:
                along = (x - cx) * u[0] + (z - cz) * u[1]
                apex.append((cx + u[0] * along * 0.75, cz + u[1] * along * 0.75))
        if shape == 'skillion':
            cap(b, mat, eave, low + rise * 0.5, colour)
            return
        band(b, mat, eave, low, apex, high, colour)
        cap(b, mat, apex, high, colour)
        cap(b, 'paint', eave, low - 0.02, '#4a2f22', down=True)
        walls(b, mat, eave, low - 0.16, low, colour)
        if tiled:
            # The red valance that hangs round a temple's eaves.
            walls(b, 'cloth', grown(eave, 0.02), low - 0.36, low - 0.16, '#7c2a22')


def openings(b, ring, low, high, detail):
    """Carved wooden windows, floor by floor."""
    floors = max(1, int((high - low) / 2.8))
    cx, cz = middle(ring)
    for p, q in edges(ring):
        length = math.dist(p, q)
        if length < 2.2:
            continue
        u = ((q[0] - p[0]) / length, (q[1] - p[1]) / length)
        nx, nz = -u[1], u[0]
        if (p[0] - cx) * nx + (p[1] - cz) * nz < 0:
            nx, nz = -nx, -nz
        yaw = math.atan2(-u[1], u[0])
        count = max(1, int(length / 2.2))
        for f in range(floors):
            y = low + (high - low) * f / floors
            tall = min(1.9 if f == 0 else 1.3, (high - low) / floors - 0.6)
            if tall < 0.5:
                continue
            for i in range(count):
                d = (i + 0.5) * length / count
                x, z = p[0] + u[0] * d + nx * 0.05, p[1] + u[1] * d + nz * 0.05
                h = y + (0.25 if f == 0 else 0.7) + tall / 2
                b.box('wood', (x, h, z), (1.35, tall + 0.2, 0.1), '#c89a6c', yaw)
                b.box('lattice', (x + nx * 0.04, h, z + nz * 0.04), (0.82, tall - 0.2, 0.06), '#b98a5e', yaw)
                b.box('wood', (x + nx * 0.02, h + tall / 2 + 0.16, z + nz * 0.02), (1.65, 0.12, 0.18), '#402a1c', yaw)


def struts(b, ring, wall, eave_y):
    """The slanting wooden struts under a temple's roof."""
    cx, cz = middle(ring)
    for p, q in edges(ring):
        length = math.dist(p, q)
        if length < 2:
            continue
        u = ((q[0] - p[0]) / length, (q[1] - p[1]) / length)
        n = max(1, int(length / 1.6))
        for i in range(n):
            e = (p[0] + u[0] * (i + 0.5) * length / n, p[1] + u[1] * (i + 0.5) * length / n)
            d = math.hypot(e[0] - cx, e[1] - cz) or 1
            inner = (cx + (e[0] - cx) * max(0.2, 1 - wall / d), cz + (e[1] - cz) * max(0.2, 1 - wall / d))
            pts = [(inner[0], eave_y - min(2.0, wall * 1.4), inner[1]), (e[0] + u[0] * 0.12, eave_y - 0.15, e[1] + u[1] * 0.12), (e[0] - u[0] * 0.12, eave_y - 0.15, e[1] - u[1] * 0.12)]
            b.face('wood', pts, '#6a4630')
            b.face('wood', pts[::-1], '#6a4630')


def raise_piece(b, solid, piece, ground, roads, detail):
    ring, tags = piece['ring'], piece['tags']
    cx, cz = middle(ring)
    size = math.sqrt(piece['area'])
    # Small things are left out further off.
    if (detail == 1 and size < 0.9) or (detail == 2 and size < 2.5):
        return None
    y = ground(cx, cz)
    low = number(tags.get('min_height')) or 0.0
    shape = tags.get('roof:shape', 'flat')
    high = number(tags.get('height'))
    if high is None:
        levels = number(tags.get('building:levels'))
        high = low + (levels * 3.0 if levels else 2.5 if 'building:part' in tags else 8.0)
    if high <= low:
        return None
    pointed = shape in ('pyramidal', 'dome', 'gabled', 'hipped', 'skillion')
    rise = number(tags.get('roof:height'))
    if rise is None:
        rise = 0.0 if not pointed else (high - low if low > 0 else min(high * 0.3, size * 0.4))
    rise = min(rise, high - low)
    krishna = math.dist((cx, cz), KRISHNA) < 9
    if krishna:
        # Above the third storey the map only blocks out the spire; that is built from the photos below.
        if low >= 8.9:
            return None
        high, rise = min(high, 12.4), min(rise, max(0.0, 12.4 - low))
    mat, colour = look(tags, krishna, 'building:colour', False)
    if mat == 'brick' and size < 1.0:
        mat, colour = 'wood', WOOD  # posts and columns
    head = high - rise
    base = y + low if low > 0 else min(ground(*p) for p in ring) - 0.4
    if head - low > 0.02:
        walls(b, mat, ring, base, y + head, colour)
        if low > 0.3:
            cap(b, mat, ring, y + low, colour, down=True)
        if not pointed or rise == 0:
            cap(b, mat, ring, y + head, colour)
        elif detail == 0 and size > 2:
            cap(b, mat, ring, y + head, colour)
        # A moulding at the head of each stone or brick course.
        if detail == 0 and size > 1.5 and mat in ('stone', 'brick'):
            walls(b, 'stone' if mat == 'stone' else 'wood', grown(ring, 0.09), y + head - 0.14, y + head, DARK_STONE if mat == 'stone' else WOOD)
        if detail == 0 and mat in ('brick', 'render') and size > 4.5 and head - low > 2.2:
            openings(b, ring, y + low, y + head, detail)
    # A rest house's roof is mapped as a flat slab in the air: give it its tiles and pitch.
    if not pointed and mat != 'stone' and low > 1.5 and high - low < 1.6 and piece['area'] > 6 and not krishna:
        roof(b, 'hipped', 'tiles', TILE, ring, y + high, y + high + min(1.4, size * 0.22), detail)
    if pointed and rise > 0:
        rmat, rcolour = look(tags, krishna, 'roof:colour', True)
        roof(b, shape, rmat, rcolour, ring, y + head, y + high, detail)
        if detail == 0 and rmat in ('tiles', 'gilt') and shape == 'pyramidal' and size > 6:
            struts(b, ring, min(1.8, size * 0.18), y + head)
    # What stops a walker: the walls that stand on the ground, never across a road.
    if detail == 0 and low < 1.2 and high > 0.4 and size > 0.3:
        top = y + min(high, 3.5)
        for p, q in edges(ring):
            length = math.dist(p, q)
            n = max(1, int(length / 1.5))
            for i in range(n):
                a = (p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)
                c = (p[0] + (q[0] - p[0]) * (i + 1) / n, p[1] + (q[1] - p[1]) * (i + 1) / n)
                mid = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
                if length / n > 0.15 and clearance(mid, roads) > 0.4:
                    solid.box('collision', (mid[0], (base + top) / 2, mid[1]), (0.25, top - base, length / n), yaw=math.atan2(c[0] - a[0], c[1] - a[1]))
    return (cx, cz, y + high, size, low, shape)


def patan(detail, ground, solid, data, world, lists):
    b = Build()
    hard = solid if detail == 0 else Build()
    roads = world.near((BOX[0], BOX[1], BOX[2], BOX[3]), 20)
    drape(b, 'paving', PAVED, ground, 0.05, '#cf9d88', [2.5, 6.0, 12.0][detail], roads, 1.6, lambda i, j: 0.88 + 0.12 * chance(i // 2, j // 2))
    tops = []
    for piece in pieces(data):
        done = raise_piece(b, hard, piece, ground, roads, detail)
        if done:
            tops.append(done)
    # A gilt finial on the highest point of every temple tower.
    done = []
    for x, z, top, size, low, shape in sorted(tops, key=lambda t: -t[2]):
        if shape in ('pyramidal', 'dome') and low > 2.5 and 0.8 < size and all(math.dist((x, z), p) > 4.5 for p in done):
            done.append((x, z))
            s = 0.45
            lathe(b, 'gilt', x, z, [(0.9 * s, top - 0.15), (1.0 * s, top + 0.3 * s), (0.4 * s, top + 0.9 * s), (0.6 * s, top + 1.4 * s), (0.1 * s, top + 2.2 * s), (0.02, top + 3.2 * s)], 8, GILT)
    # Krishna Mandir's crown, which the map only blocks out: the curved spire and the little pavilions
    # at the corners of each storey.
    cx, cz = KRISHNA
    y = ground(cx, cz)
    n = [12, 8, 6][detail]
    lathe(b, 'stone', cx, cz, [(3.3, y + 12.4), (3.15, y + 14.0), (2.7, y + 15.8), (2.0, y + 17.3), (1.2, y + 18.3), (1.5, y + 18.7), (0.6, y + 19.1)], n, DARK_STONE)
    lathe(b, 'gilt', cx, cz, [(0.5, y + 19.0), (0.18, y + 19.7), (0.3, y + 20.0), (0.02, y + 20.9)], 8, GILT)
    # Square to the temple's own walls.
    core = max((p for p in pieces(data) if math.dist(middle(p['ring']), KRISHNA) < 2 and len(p['ring']) == 4 and p['area'] < 40), key=lambda p: p['area'])
    turn = math.atan2(core['ring'][1][1] - core['ring'][0][1], core['ring'][1][0] - core['ring'][0][0])
    c, sn = math.cos(turn), math.sin(turn)
    def at(u, v):
        return (cx + u * c - v * sn, cz + u * sn + v * c)
    if detail < 2:
        for base, half, size in ((6.4, 4.1, 1.0), (9.8, 3.3, 0.9), (12.4, 2.7, 0.8)):
            # The storey's floor, and the pavilions standing on its corners and sides.
            corners = [at(-half - 0.5, -half - 0.5), at(half + 0.5, -half - 0.5), at(half + 0.5, half + 0.5), at(-half - 0.5, half + 0.5)]
            if signed(corners) > 0:
                corners = corners[::-1]
            walls(b, 'stone', corners, y + base - 0.3, y + base, DARK_STONE)
            cap(b, 'stone', corners, y + base, DARK_STONE)
            cap(b, 'stone', corners, y + base - 0.3, DARK_STONE, down=True)
            for u, v in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)):
                px, pz = at(u * half, v * half)
                for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    b.box('stone', (px + dx * 0.36 * size, y + base + 0.55 * size, pz + dz * 0.36 * size), (0.14, 1.1 * size, 0.14), DARK_STONE, -turn)
                lathe(b, 'stone', px, pz, [(0.72 * size, y + base + 1.1 * size), (0.62 * size, y + base + 1.35 * size), (0.45 * size, y + base + 1.9 * size), (0.15 * size, y + base + 2.3 * size), (0.02, y + base + 2.7 * size)], 8, DARK_STONE)
    # Garuda on his pillar, facing Krishna Mandir from the east.
    x, z = KRISHNA[0] + 11.5, KRISHNA[1]
    y = ground(x, z)
    b.box('stone', (x, y + 0.3, z), (1.5, 0.9, 1.5), STONE)
    lathe(b, 'stone', x, z, [(0.34, y + 0.7), (0.28, y + 6.0), (0.55, y + 6.3), (0.6, y + 6.5)], 10, STONE)
    b.blob('gilt', (x, y + 7.0, z), 0.42, GILT, seed=5, squash=1.2)
    b.blob('gilt', (x, y + 7.62, z), 0.24, GILT, seed=6, squash=1)
    for s in (-1, 1):
        pts = [(x, y + 6.7, z + 0.2 * s), (x + 0.1, y + 7.55, z + 1.0 * s), (x, y + 7.2, z + 0.2 * s)]
        b.face('gilt', pts, DARK_GILT)
        b.face('gilt', pts[::-1], DARK_GILT)
    hard.box('collision', (x, y + 1.2, z), (1.5, 3.0, 1.5))
    # The great bell between its stone posts.
    x, z = -3943.0, 1822.0
    y = ground(x, z)
    b.box('stone', (x, y + 0.4, z), (2.6, 1.0, 4.6), STONE)
    for s in (-1.7, 1.7):
        b.box('stone', (x, y + 2.6, z + s), (0.5, 3.6, 0.5), DARK_STONE)
    b.box('wood', (x, y + 4.5, z), (0.7, 0.35, 4.4), WOOD)
    lathe(b, 'metal', x, z, [(1.05, y + 2.1), (0.85, y + 2.4), (0.7, y + 3.3), (0.35, y + 3.8), (0.1, y + 4.35)], 16 if detail == 0 else 8, '#6b5a35')
    for k in (-1, 1):
        ring = [(x - 1.0, z + k * 0.02), (x + 1.0, z + k * 0.02)]
        b.face('gilt', [(x - 1.2, y + 4.66, z - 2.5), (x - 1.2, y + 4.66, z + 2.5), (x, y + 5.6, z + 1.6), (x, y + 5.6, z - 1.6)][::1 if k < 0 else -1], DARK_GILT)
    b.face('gilt', [(x + 1.2, y + 4.66, z + 2.5), (x + 1.2, y + 4.66, z - 2.5), (x, y + 5.6, z - 1.6), (x, y + 5.6, z + 1.6)], DARK_GILT)
    hard.box('collision', (x, y + 1.5, z), (2.6, 3.0, 4.6))
    lists['flocks'].append([-3933.0, 1832.0, 7, 70])
    lists['flocks'].append([-3930.0, 1880.0, 6, 50])
    return b


def clears(data):
    """Ground where the generated town must leave no house."""
    out = [PAVED]
    for p in pieces(data):
        if p['area'] > 6:
            out.append(grown(p['ring'], 1.5))
    return out
