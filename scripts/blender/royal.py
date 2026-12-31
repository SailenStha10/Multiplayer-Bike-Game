# Narayanhiti Palace and the Garden of Dreams.
#
# Measured: every outline, drive, lawn, hedge, pond, path and wall from OpenStreetMap (places.json).
# From photos (CREDITS.md): the pink palace with its flared pagoda tower and the tall window in it, the
# stepped spire beside it, rows of flagpoles over the hedge, the white lattice gate between dark lodges;
# the garden's white pavilions, urns, balustrades, pergola, half-round pool and grass amphitheatre.
# ESTIMATED: every height, the palace's windows and back, where pavilions stand that the map leaves out,
# and the planting.
import math
import campus
from campus import SIGNS, Block, board, compound, hedge, mouth, off_road, panes, porch, standing
from common import Build, chance, clearance, inside
from facade import GLASS, Site, Wall, clipped, column, flag, flowers, lawn, norfolk, tree
from ground import PLACES, apron, area, baluster_line, band, bench, fence, flat, grown, lamp, middle, mix, near_line, outline_of, palm, posts, rail, trees_in, turn, urn
from parks import lathe
from temples import beam

PINK, DEEP, PALE, EAVE = '#e2a48c', '#cc7a5c', '#f0c4ae', '#3f5a55'


def deck_roof(b, ring, y, over, rise, detail, colour='#4d6660', soffit='#8a4a36'):
    """A wide low roof round a rectangle (four corners, seen from above): dark tiles, a deep eave."""
    c = middle(ring)
    out = []
    for p in ring:
        d = math.dist(p, c)
        out.append((c[0] + (p[0] - c[0]) * (1 + over / d), c[1] + (p[1] - c[1]) * (1 + over / d)))
    inn = [mix(c, p, 0.72) for p in ring]
    if turn(ring) > 0:
        out, inn = out[::-1], inn[::-1]
    for k in range(4):
        n = (k + 1) % 4
        b.face('tiles', [(out[k][0], y, out[k][1]), (out[n][0], y, out[n][1]), (inn[n][0], y + rise, inn[n][1]), (inn[k][0], y + rise, inn[k][1])], colour)
        w = Wall(b, out[k], out[n], y - 0.32)
        w.quad('wood', 0, w.length, 0, 0.34, 0, '#35302c')
        if detail < 2:
            beam(b, 'tiles', (out[k][0], y + 0.08, out[k][1]), (inn[k][0], y + rise + 0.08, inn[k][1]), 0.22, '#5c756e')
    b.face('render', [(p[0], y - 0.32, p[1]) for p in out[::-1]], soffit)
    return inn, y + rise


def offset(ring, by):
    """An outline moved square to its sides: out where `by` is positive. Its corners stay matched."""
    n, s, out = len(ring), 1 if turn(ring) > 0 else -1, []
    for i in range(n):
        a, p, c = ring[i - 1], ring[i], ring[(i + 1) % n]
        l0, l1 = math.dist(a, p) or 1, math.dist(p, c) or 1
        n0, n1 = ((p[1] - a[1]) / l0 * s, -(p[0] - a[0]) / l0 * s), ((c[1] - p[1]) / l1 * s, -(c[0] - p[0]) / l1 * s)
        k = by / max(0.45, 1 + n0[0] * n1[0] + n0[1] * n1[1])
        out.append((p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k))
    return out


def pitched(b, ring, y, eave, detail, colour='#8a6a5e', rise=0.52, under='#e8c8b8'):
    """A tiled roof sloping up from deep eaves on every side to a low flat crown, so that a wing is no box."""
    room = 2 * area(ring) / sum(math.dist(p, q) for p, q in zip(ring, ring[1:] + ring[:1]))
    deep = min(3.4, room * 0.4)
    out, inn = offset(ring, eave), offset(ring, -deep)
    if turn(ring) > 0:
        out, inn = out[::-1], inn[::-1]
    top = y + (eave + deep) * rise
    for k in range(len(out)):
        n = (k + 1) % len(out)
        l = math.dist(out[k], out[n])
        if l < 0.05:
            continue
        f = [(out[k][0], y, out[k][1]), (out[n][0], y, out[n][1]), (inn[n][0], top, inn[n][1]), (inn[k][0], top, inn[k][1])]
        b.face('tiles', f, colour, uv=[(0, 0), (l / 2, 0), (l / 2, (eave + deep) / 2), (0, (eave + deep) / 2)])
        w = Wall(b, out[k], out[n], y)
        w.quad('wood', 0, l, -0.26, 0.02, 0, '#6b4030')
        if detail < 2:
            beam(b, 'tiles', (out[k][0], y + 0.07, out[k][1]), (inn[k][0], top + 0.07, inn[k][1]), 0.2, '#6f5148')
            beam(b, 'tiles', (inn[k][0], top + 0.05, inn[k][1]), (inn[n][0], top + 0.05, inn[n][1]), 0.2, '#6f5148')
    flat(b, 'render', out, y - 0.26, under, True)
    flat(b, 'tiles', inn, top, '#7b5f55')
    return top


def creeper(b, x, y, z, w, wide, drop, seed, bloom=False):
    """Leaves trailing over the top of a wall and down its face, thinning out toward the tips."""
    for k in range(int(34 * wide)):
        u, f = (chance(seed, k) - 0.5) * wide, chance(k, seed, 2) ** 1.5
        long = drop * (0.35 + 0.65 * abs(math.sin(u * 2.3 + seed)))
        o = 0.17 + 0.1 * chance(k, 3, seed) * (1 - f)
        h = y + 0.16 - f * long
        side = 0.22 * (1 - f * 0.4)
        px, pz = x + w.e[0] * u + w.n[0] * o, z + w.e[1] * u + w.n[1] * o
        a = (chance(k, seed, 5) - 0.5) * 2.2
        c, s = math.cos(a) * side, math.sin(a) * side
        at = lambda i, j, d: (px + w.e[0] * (i * c - j * s) + w.n[0] * d, h + i * s + j * c, pz + w.e[1] * (i * c - j * s) + w.n[1] * d)
        tone = ('#d23f86', '#e05a9c', '#b8307a')[k % 3] if bloom and k % 3 else ('#4a7434', '#3b6029', '#5a8a3e', '#456d31')[k % 4]
        b.face('foliage', [at(-0.12, -0.55, 0.03), at(0.36, 0.0, 0.08), at(0.0, 0.6, 0.0), at(-0.36, 0.05, 0.07)], tone)


def spire(b, solid, x, z, y, detail):
    """The slim stepped tower: a cross in plan, drawing in as it climbs, under a small crown."""
    steps = [(2.5, 0, 9), (2.15, 9, 17), (1.8, 17, 24), (1.45, 24, 30), (1.1, 30, 34.5)]
    for r, h0, h1 in steps:
        for wx, wz in ((r, r * 0.62), (r * 0.62, r)):
            b.box('render', (x, y + (h0 + h1) / 2 - 0.3, z), (wx * 2, h1 - h0 + 0.6, wz * 2), PALE, 0.09, skip=('bottom',))
        if detail < 2:
            b.box('render', (x, y + h1, z), (r * 2.08, 0.3, r * 1.36), DEEP, 0.09)
            b.box('render', (x, y + h1, z), (r * 1.36, 0.3, r * 2.08), DEEP, 0.09)
            for k in range(4):
                a = k * math.pi / 2 - 0.09
                p, q = (x + math.cos(a) * (r + 0.03), z + math.sin(a) * (r + 0.03)), (-math.sin(a) * 0.2, math.cos(a) * 0.2)
                f = [(p[0] + q[0], y + h0 + 0.8, p[1] + q[1]), (p[0] - q[0], y + h0 + 0.8, p[1] - q[1]), (p[0] - q[0], y + h1 - 0.8, p[1] - q[1]), (p[0] + q[0], y + h1 - 0.8, p[1] + q[1])]
                b.face('paint', f, '#7a4a3c')
    lathe(b, 'metal', x, z, [(1.25, y + 34.5), (1.3, y + 34.9), (0.8, y + 35.3), (0.7, y + 36.4), (0.2, y + 37.2), (0.06, y + 39.5)], 8, '#4d6660')
    if detail == 0:
        solid.box('collision', (x, y + 4, z), (5, 9, 5))


def pagoda_tower(b, solid, w, m, base, detail):
    """The great tower over the door: a waisted shaft with a tall arched window, flaring under two dark roofs."""
    # Half widths by height: narrow in the middle, wide under the eaves.
    prof = [(5.6, 0), (5.35, 5), (5.1, 10), (5.05, 14), (5.3, 17.5), (5.9, 20), (6.7, 21.6)]
    depth = 9.4
    y = base
    at = lambda u, h, o: w.at(m + u, h, o)
    for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
        d0, d1 = r0 - 5.05, r1 - 5.05
        q = lambda r, d, h: [at(-r, h, 0.6 + d), at(r, h, 0.6 + d), at(r, h, 0.6 - depth - d), at(-r, h, 0.6 - depth - d)]
        lo, hi = q(r0, d0, h0), q(r1, d1, h1)
        for k in range(4):
            n = (k + 1) % 4
            b.face('render', [lo[k], lo[n], hi[n], hi[k]], PALE)
            if detail < 2:
                beam(b, 'render', lo[k], hi[k], 0.5, PINK)
    # The window: a pointed oval of glass in a carved frame, from the hall to near the eaves.
    n = (22, 14, 8)[detail]
    def half(h):
        f = (h - 4.2) / 14.6
        return 2.45 * (0.72 + 0.5 * f) * math.sqrt(max(0, 1 - max(0, (f - 0.55) / 0.45) ** 2)) if f > 0.55 else 2.45 * (0.72 + 0.5 * f)
    bulge = lambda h: 0.64 + max(0, 5.35 - 5.05 - (h - 5) * 0.03 if h < 14 else (h - 14) * 0.075)
    hs = [4.2 + 14.6 * k / n for k in range(n + 1)]
    for h0, h1 in zip(hs, hs[1:]):
        o0, o1 = bulge(h0) + 0.1, bulge(h1) + 0.1
        b.face('glass', [at(-half(h0), h0, o0), at(half(h0), h0, o0), at(half(h1), h1, o1), at(-half(h1), h1, o1)], GLASS)
        if detail < 2:
            for sg in (-1, 1):
                beam(b, 'paint', at(sg * half(h0), h0, o0 + 0.1), at(sg * half(h1), h1, o1 + 0.1), 0.34, '#8c4a38')
            for f in (-0.6, -0.2, 0.2, 0.6):
                beam(b, 'metal', at(f * half(h0), h0, o0 + 0.05), at(f * half(h1), h1, o1 + 0.05), 0.07, '#e9d9c8')
    if detail < 2:
        for h in (6.2, 8.4, 10.6, 12.8, 15.0):
            beam(b, 'metal', at(-half(h), h, bulge(h) + 0.16), at(half(h), h, bulge(h) + 0.16), 0.09, '#e9d9c8')
        # Slim windows either side and on the flanks; carved brackets under the eave.
        for sg in (-1, 1):
            for h in (5.5, 11.5):
                f = [at(sg * 4.1 - 0.28, h, 0.98), at(sg * 4.1 + 0.28, h, 0.98), at(sg * 4.1 + 0.28, h + 3.6, 0.98), at(sg * 4.1 - 0.28, h + 3.6, 0.98)]
                b.face('paint', f, '#5b3a30')
        for k in range(13 if detail == 0 else 7):
            u = -6.2 + 12.4 * k / (12 if detail == 0 else 6)
            for o0, o1, s in ((2.2, 3.6, 1), (0.6 - depth - 1.7, 0.6 - depth - 3.0, -1)):
                beam(b, 'wood', at(u, 20.2, o0 - s * 0.9), at(u, 21.7, o1), 0.2, '#5a3526')
    r, d = 6.7, 1.65
    ring = [at(-r, 0, 0.6 + d)[::2], at(r, 0, 0.6 + d)[::2], at(r, 0, 0.6 - depth - d)[::2], at(-r, 0, 0.6 - depth - d)[::2]]
    inn, h = deck_roof(b, ring, y + 21.9, 2.4, 1.9, detail)
    # A band of windows between the roofs, then the upper roof and its crown.
    for k in range(4):
        v = Wall(b, inn[k], inn[(k + 1) % 4], h - 0.2)
        v.quad('render', 0, v.length, 0, 1.5, 0, PINK)
        if detail < 2:
            v.quad('paint', 0.5, v.length - 0.5, 0.35, 1.2, 0.03, '#4a2c22')
            for j in range(9):
                v.slab('wood', 0.5 + j * (v.length - 1.1) / 8, 0.6 + j * (v.length - 1.1) / 8, 0.35, 1.2, 0.08, '#c98a5e')
    top, h = deck_roof(b, inn, h + 1.5, 1.5, 2.0, detail)
    last, h = deck_roof(b, [mix(middle(top), p, 0.6) for p in top], h + 0.3, 0.8, 1.1, detail)
    c = middle(last)
    lathe(b, 'gilt', *c, [(0.8, h - 0.4), (0.9, h + 0.3), (0.45, h + 0.7), (0.62, h + 1.1), (0.25, h + 1.6), (0.32, h + 2.0), (0.05, h + 3.8)], (12, 8, 5)[detail], '#b9893a')
    if detail == 0:
        p = at(0, 6, 0.6 - depth / 2)
        solid.box('collision', p, (11, 14, depth), yaw=w.yaw)


PALACE, STATE, WINGS = 169444000, 169443994, (169443992, 206868396, 126183890, 802516428, 206868352, 126183910)
NARA_GATE = (-4644.8, -2589.5)


def narayanhiti(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4630, -2750), 0.1, detail)
    segments = world.near((-4900, -3110, -4230, -2560), 20)
    s.segments = segments
    get = lambda i: outline_of('narayanhiti', i)
    plans = []
    def plan_of(ident):
        """The map's outline; the wing with a lane passing under its corner stops short of the lane."""
        if ident != 169443994:
            return get(ident)
        return [(-4499.42, -2727.99), (-4497.5, -2743.07), (-4540.68, -2748.52), (-4540.46, -2750.32), (-4555.6, -2752.24), (-4555.04, -2756.67), (-4566.8, -2758.1), (-4568.7, -2746.0), (-4570.4, -2735.6), (-4560.47, -2734.32), (-4560.29, -2735.69)]
    def house(ident, floors, rise, colour=PINK, seed=1, eave=1.0, bay=3.6, roof=True):
        p = off_road(plan_of(ident), segments, 0.8)
        plans.append(p)
        o = Block(s, p, floors, rise, 'render', colour)
        # What a visitor walks past; the staff blocks behind are plainer.
        fine = ident in (PALACE, STATE, 169443992)
        if ident == 169443994:
            # The room over the lane, joining the two wings.
            y = ground(-4573, -2751) + 4.7
            b.box('render', (-4574.0, y + 1.6, -2751.6), (14.5, 3.2, 8.5), PINK, -0.12)
            for h in (0.1, 3.2):
                b.box('render', (-4574.0, y + h, -2751.6), (14.7, 0.3, 8.8), PALE, -0.12)
            if detail < 2:
                for sg in (-1, 1):
                    for u in (-4.5, -1.5, 1.5, 4.5):
                        b.box('glass', (-4574.0 + u + sg * 0.5, y + 1.7, -2751.6 + sg * 4.24 - u * -0.12), (1.5, 1.5, 0.08), GLASS, -0.12)
        for w in o.walls:
            if w.length < 1.2:
                continue
            for f in range(floors):
                # A pale band under each floor, brick-red spandrels, windows in deep frames.
                w.slab('render', -0.05, w.length + 0.05, f * rise + rise - 0.35, f * rise + rise - 0.05, 0.16, PALE)
                k = max(1, round(w.length / bay))
                if w.length < 2.4:
                    continue
                for i in range(k):
                    u = w.length * (i + 0.5) / k
                    if detail < 2:
                        w.slab('paint', u - min(1.25, w.length / k / 2 - 0.2), u + min(1.25, w.length / k / 2 - 0.2), f * rise + 0.8, f * rise + rise - 0.55, 0.05, DEEP)
                    panes(w, u, f * rise + 1.0, min(2.0, w.length / k - 0.8), rise - 1.75, detail, 3, '#5b3a30', out=0.09)
                    if detail < 2:
                        # A sunshade over the window and a stone sill under it.
                        wide = min(2.0, w.length / k - 0.8) / 2 + 0.22
                        w.slab('render', u - wide, u + wide, f * rise + rise - 0.72, f * rise + rise - 0.6, 0.55, PALE)
                        w.slab('render', u - wide, u + wide, f * rise + 0.84, f * rise + 0.97, 0.22, PALE)
                        if detail == 0 and fine:
                            for sg in (-1, 1):
                                v = u + sg * (wide - 0.12)
                                w.slab('render', v - 0.05, v + 0.05, f * rise + rise - 0.98, f * rise + rise - 0.72, 0.3, PALE)
                if detail < (2 if fine else 1) and f == 0:
                    # Piers from the ground to the eaves between the bays, on a stepped foot.
                    for i in range(k + 1):
                        u = min(w.length - 0.24, max(0.24, w.length * i / k))
                        w.slab('render', u - 0.24, u + 0.24, min(0, o.low), floors * rise - 0.3, 0.3, colour)
                        w.slab('render', u - 0.32, u + 0.32, 0.0, 0.55, 0.38, PALE)
                        w.slab('render', u - 0.33, u + 0.33, floors * rise - 0.62, floors * rise - 0.3, 0.4, PALE)
        # Brackets under the eaves, then the roof itself.
        if detail == 0 and fine:
            for w in o.walls:
                for i in range(int(w.length / 1.9)):
                    u = (i + 0.5) * w.length / max(1, int(w.length / 1.9))
                    beam(b, 'wood', w.at(u, o.high - 0.75, 0.1), w.at(u, o.high - 0.08, max(0.5, eave * 0.85)), 0.11, '#6b4030', sides=(0, 1, 2))
        o.crown = pitched(b, o.ring, o.y + o.high + 0.2, max(0.6, eave), detail)
        return o
    # ---- the palace: two storeys either side, the hall and the tower in the middle ----
    o = house(PALACE, 2, 4.6, seed=71, roof=False)
    fronts = sorted((w for w in o.walls if w.n[1] > 0.85), key=lambda w: -w.length)
    mid = min(fronts, key=lambda w: math.dist(w.at(w.length / 2, 0)[::2], (-4631.6, -2741)))
    L = mid.length
    # The middle outline is two short walls side by side; the porch takes the wider reach.
    c = (-4629.5, -2741.2)
    u0 = (c[0] - mid.a[0]) * mid.e[0] + (c[1] - mid.a[1]) * mid.e[1]
    f = mid
    f.slab('render', u0 - 9, u0 + 9, 0, 12.4, 0.35, PINK, -9)
    f.slab('tiles', u0 - 9.8, u0 + 9.8, 12.4, 12.65, 1.3, EAVE, -9.4)
    for sg in (-1, 1):
        if detail < 2:
            for k in range(2):
                u = u0 + sg * (6.9 + k * 1.5) - 0.0
                f.slab('render', u - 0.22, u + 0.22, 0, 12.2, 0.55, PALE)
            for h in (1.2, 5.8, 9.6):
                f.quad('glass', u0 + sg * 7.65 - 0.45, u0 + sg * 7.65 + 0.45, h, h + 2.3, 0.4, GLASS)
    pagoda_tower(b, solid, f, u0, f.y, detail)
    # The deep porch over the steps, on four square posts, with the great doors behind.
    porch(o, f, u0 - 5.4, u0 + 5.4, 4.6, 5.4, DEEP, 4, 1.0, None, post=PALE)
    f.slab('tiles', u0 - 6.0, u0 + 6.0, 5.65, 5.9, 6.0, EAVE)
    # Loggias on the wings: rows of slim posts before a shaded wall.
    for w in fronts[:4]:
        if w is mid or w.length < 9:
            continue
        w.slab('render', 0.2, w.length - 0.2, 4.2, 4.5, 1.5, PALE)
        n = max(3, round(w.length / 1.9))
        for k in range(n + 1 if detail < 2 else 0):
            u = 0.35 + (w.length - 0.7) * k / n
            w.slab('render', u - 0.13, u + 0.13, min(0, o.low), 4.2, 1.47, PALE, 1.2)
            w.slab('render', u - 0.2, u + 0.2, 3.85, 4.2, 1.54, PALE, 1.13)
            w.slab('render', u - 0.2, u + 0.2, 0, 0.3, 1.54, PALE, 1.13)
        if detail < 2:
            # Balustrades between the posts below, and along the balcony over them.
            for h in (0.0, 4.5):
                w.slab('render', 0.35, w.length - 0.35, h + 0.82, h + 0.95, 1.42, PALE, 1.24)
                for i in range(int(w.length / (0.44 if detail == 0 else 1.6))):
                    u = 0.5 + i * (0.44 if detail == 0 else 1.6)
                    if u < w.length - 0.4:
                        w.slab('render', u - 0.05, u + 0.05, h, h + 0.82, 1.37, PALE, 1.29)
    x, z = f.at(u0 + 13.5, 0, -6)[::2]
    spire(b, solid, x, z, o.y + 6.5, detail)
    # Low roofs with skylights over the halls behind.
    if detail < 2:
        for dx, dz, wx, wz in ((-34, -12, 16, 9), (24, -13, 14, 8), (-14, -20, 8, 7)):
            p = (-4630 + dx, -2744 + dz)
            if all(inside((p[0] + i * wx / 2, p[1] + j * wz / 2), plans[0]) for i in (-1, 1) for j in (-1, 1)):
                q = [(p[0] - wx / 2, p[1] + wz / 2), (p[0] + wx / 2, p[1] + wz / 2), (p[0] + wx / 2, p[1] - wz / 2), (p[0] - wx / 2, p[1] - wz / 2)]
                for a, d in zip(q, q[1:] + q[:1]):
                    Wall(b, a, d, o.y + o.high).quad('render', 0, math.dist(a, d), 0, 1.9, 0, PINK)
                deck_roof(b, q, o.y + o.high + 1.9, 1.0, 1.2, detail)
    # ---- the wings and offices round it ----
    house(STATE, 2, 4.4, seed=72)
    house(169443992, 2, 3.6, seed=73)
    for i, ident in enumerate(ANNEXES):
        big = area(get(ident)) > 180
        house(ident, 2 if big else 1, 3.4, PINK if big else '#ecdccb', seed=90 + i, eave=0.6)
    t = house(206868396, 1, 4.0, '#e9d9c8', seed=74)
    d = t.facing(-4640, -2690, 5)
    porch(t, d, d.length / 2 - 2.2, d.length / 2 + 2.2, 2.9, 1.8, PALE, 2, 0.8, None)
    board(d, d.length / 2, 3.0, 5.4, 0.62, 1.95, '#7c2418', [('ticketNe', 0.42, '#ffffff')], detail)
    for i, ident in enumerate(WINGS[2:]):
        house(ident, 2, 3.4, '#ecdccb', seed=75 + i, eave=0.7)
    # ---- the forecourt: lawns, hedges, the double row of flagpoles, the round pool in the wood ----
    front = get(199309172)
    # One lawn from the palace to the gate, right up to the drives' kerbs.
    lawn(b, [(-4745, -2764), (-4562, -2764), (-4562, -2596), (-4600, -2594), (-4664, -2602), (-4742, -2614)], ground, segments, clearance, detail, 1.5, 0.12)
    court = [(-4653.4, -2717.4), (-4604.2, -2711.1), (-4602.5, -2723.5), (-4655.2, -2730)]
    for q in (get(802349380),):
        flat(b, 'tarmac', q, lambda x, z: ground(x, z) + 0.09, '#ffffff')
    row = [(-4655.4, -2704.8), (-4605.2, -2698.2)]
    k = 20
    for i in range(k):
        a, c1 = mix(*row, i / k), mix(*row, (i + 1) / k)
        hedge(b, a, c1, ground, detail, segments, 1.15, '#2c5a26')
    if detail == 0:
        solid.box('collision', (*(mix(*row, 0.5)[:1]), ground(*mix(*row, 0.5)) + 0.6, mix(*row, 0.5)[1]), (50.5, 1.4, 0.8), yaw=-math.atan2(row[1][1] - row[0][1], row[1][0] - row[0][0]))
    for i in range(30):
        # White poles all along the hedge and round the drive's bend, bare as in every photo.
        p = mix((-4676.5, -2703.5), (-4589, -2692.4), i / 29)
        if clearance(p, segments) > 0.6:
            y = ground(*p)
            b.tube('metal', (p[0], y - 0.2, p[1]), 0.07, 0.045, 10.5, (7, 5, 3)[detail], '#e6e9ea', cap=False)
            if detail < 2:
                b.blob('gilt', (p[0], y + 10.4, p[1]), 0.12, '#c9973a')
    p = (-4629, -2690)
    flag(b, *p, ground(*p), 15, detail)
    # Round flower beds and clipped trees on the great lawn.
    for i, (x, z, r) in enumerate(((-4628, -2676, 5.2), (-4650, -2684, 2.6), (-4608, -2678, 2.6))):
        y = ground(x, z)
        band(b, 'stone', [(x + r * math.cos(a * math.tau / 24), z + r * math.sin(a * math.tau / 24)) for a in range(24)], 0, 0.3, lambda u, v: ground(u, v) + 0.16, '#d9d2c4', True)
        if detail == 0:
            for q in range(int(r * r * 2.6)):
                a, d = q * 2.39996, r * 0.92 * math.sqrt((q + 0.5) / (r * r * 2.6))
                flowers(b, x + d * math.cos(a), ground(x, z) + 0.02, z + d * math.sin(a), 0.42, (('#d8322c', '#e84a3a'), ('#f0a21c', '#f3c23a'), ('#f0eee6', '#e58ab0'))[int(d / r * 2.99)], 12, q + i * 90)
            clipped(b, x, y + 1.0, z, 0.9, detail, seed=i)
    for i, p in enumerate(((-4668, -2700), (-4594, -2688), (-4668, -2664), (-4602, -2660), (-4648, -2655), (-4618, -2652))):
        if clearance(p, segments) > 1.4:
            norfolk(b, p[0], ground(*p), p[1], 9 + i % 3 * 2.4, detail, seed=i)
            if detail == 0:
                solid.box('collision', (p[0], ground(*p) + 1.2, p[1]), (0.45, 2.4, 0.45))
    pool = get(167705509)
    y = max(ground(*p) for p in pool)
    lip = pool if turn(pool) < 0 else pool[::-1]
    for a, c1 in zip(lip, lip[1:] + lip[:1]):
        for u, v in ((a, c1), (c1, a)):
            w = Wall(b, u, v, y)
            w.quad('stone', 0, w.length, -0.9, 0.42, 0.0 if u is a else -0.3, '#cfc8ba')
        if detail == 0:
            Wall(solid, a, c1, y).quad('collision', 0, math.dist(a, c1), -0.9, 0.42, 0, '#ffffff')
    band(b, 'stone', lip, -0.05, 0.35, y + 0.42, '#e2dccf', True)
    flat(b, 'glass', grown(pool, -0.2), y + 0.26, GLASS)
    # ---- the south gate: white lattice leaves between white piers, dark tiled lodges either side ----
    south_gate(b, solid, ground, detail)
    for ident in (239546404, 680355308):
        p = off_road(get(ident), segments, 0.6)
        plans.append(p)
        q = Block(s, p, 1, 3.6, 'render', '#ecdccb')
        for w in q.walls:
            k = max(1, round(w.length / 3.2))
            for i in range(k):
                if w.length > 2.6:
                    panes(w, w.length * (i + 0.5) / k, 1.0, 1.3, 1.5, detail, 2, '#efe9dc')
            if detail < 2:
                for i in range(k + 1):
                    u = min(w.length - 0.2, max(0.2, w.length * i / k))
                    w.slab('render', u - 0.2, u + 0.2, min(0, q.low), 3.5, 0.16, PALE)
                w.slab('render', -0.05, w.length + 0.05, 0.0, 0.7, 0.1, DEEP)
                w.slab('render', -0.1, w.length + 0.1, 3.28, 3.5, 0.24, PALE)
        pitched(b, q.ring, q.y + 3.72, 1.0, detail, '#7d6a64')
    # ---- the wall right round the palace grounds, 1.5 km of it, and the old trees inside ----
    yard = outline_of('narayanhiti', 24758025)
    gates = [(NARA_GATE[0] - 0.5, NARA_GATE[1] + 12, 13), (-4563.8, -3091.5, 5), (-4436, -2632, 9)]
    near = lambda p: p[0] < -4236
    kept = [[tuple(q) for q in o['p'][:-1]] for o in PLACES['narayanhiti'] if 'building' in o['tags'] and len(o['p']) > 3]
    runs = compound(s, yard, segments, gates, kept, detail, 2.6, 'brick', '#e8cfc2', '#e9e0d0', limit=near)
    if detail == 0:
        # Coils of wire along the top, as round every guarded ground.
        for i, (p, q) in enumerate(runs):
            if i % 2 == 0:
                m = mix(p, q, 0.5)
                h = max(ground(*p), ground(*q)) + 2.95
                beam(b, 'metal', (p[0], h, p[1]), (q[0], h, q[1]), 0.05, '#9aa0a4', sides=(0, 2))
    for q in kept:
        plans.append(q)
    wood = get(206871190)
    busy = lambda p: any(inside(p, q) or near_line(p, q) < 3.5 for q in plans) or near_line(p, pool) < 4 or inside(p, pool)
    lawn(b, wood, ground, segments, clearance, max(1, detail), 3.0, 0.4)
    trees_in(s, lists, wood, segments, 60, 11, busy, (1.2, 1.8), 6.5)
    trees_in(s, lists, get(206874132), segments, 30, 12, busy, (1.2, 1.8), 6.5, 3.0)
    trees_in(s, lists, get(206874131), segments, 12, 13, busy, (1.1, 1.5), 6.0)
    trees_in(s, lists, get(206874135), segments, 14, 14, busy, (1.1, 1.5), 6.0)
    trees_in(s, lists, [(-4860, -2760), (-4745, -2760), (-4745, -2960), (-4822, -2960)], segments, 26, 15, busy, (1.2, 1.8), 8.0)
    standing(b, solid, ground, -4659.5, -2622.5, 0.12, 6.0, 1.7, '#7c2418', [('narayanhiti', 0.5, '#ffffff'), ('narayanhitiEn', 0.36, '#f3d34a')], detail, 1.0)
    return b


def south_gate(b, solid, ground, detail):
    """Three pairs of white lattice leaves across the end of Durbar Marg, with lamps on the piers."""
    # The line of the wall on both sides, and the way in between, which stands open.
    a, c = (-4664.5, -2590.8), (-4625.0, -2585.2)
    e = ((c[0] - a[0]) / math.dist(a, c), (c[1] - a[1]) / math.dist(a, c))
    n, yaw = (-e[1], e[0]), math.atan2(-e[1], e[0])
    o = (a[0] + e[0] * 16.2, a[1] + e[1] * 16.2)
    y = ground(*o)
    at = lambda u, h, v=0.0: (o[0] + e[0] * u + n[0] * v, y + h, o[1] + e[1] * u + n[1] * v)
    for u in (-4.4, 4.4):
        b.box('render', at(u, 2.0), (0.95, 4.6, 0.95), '#f4f2ea', yaw, skip=('bottom',))
        b.box('render', at(u, 4.4), (1.25, 0.22, 1.25), '#e2ddd0', yaw)
        if detail < 2:
            b.box('render', at(u, 4.65), (0.8, 0.3, 0.8), '#f4f2ea', yaw)
            b.tube('lamp', at(u, 4.8), 0.18, 0.26, 0.5, 8, '#f4ecd2')
            b.tube('metal', at(u, 5.3), 0.3, 0.02, 0.25, 8, '#2b2e31')
        if detail == 0:
            solid.box('collision', at(u, 2.0), (0.95, 4.6, 0.95), yaw=yaw)
    def leaf(p, q):
        """One lattice leaf between two places on the ground."""
        w = Wall(b, p, q, y)
        for u in (0.04, w.length - 0.12):
            w.slab('metal', u, u + 0.08, 0.15, 3.7, 0.05, '#f2f3f0', -0.03)
        for h in (0.15, 0.9, 3.55):
            w.slab('metal', 0, w.length, h, h + 0.1, 0.05, '#f2f3f0', -0.03)
        if detail == 2:
            w.quad('metal', 0, w.length, 0.2, 3.6, 0, '#dfe1de')
            return
        k = max(3, round(w.length / (0.34 if detail == 0 else 0.8)))
        g = w.length / k
        rows = 9 if detail == 0 else 4
        for i in range(k):
            for j in range(rows):
                h0, h1 = 0.95 + j * 2.6 / rows, 0.95 + (j + 1) * 2.6 / rows
                for u, v in ((i * g, (i + 1) * g), ((i + 1) * g, i * g)):
                    f = [w.at(u - 0.02, h0, 0.01), w.at(u + 0.02, h0, 0.01), w.at(v + 0.02, h1, 0.01), w.at(v - 0.02, h1, 0.01)]
                    b.face('metal', f, '#f2f3f0')
                    b.face('metal', f[::-1], '#f2f3f0')
        if detail == 0:
            Wall(solid, p, q, y).quad('collision', 0, math.dist(p, q), 0, 3.7, 0, '#ffffff')
            Wall(solid, q, p, y).quad('collision', 0, math.dist(p, q), 0, 3.7, 0, '#ffffff')
    g = lambda u, v=0.0: at(u, 0, v)[::2]
    leaf(g(4.95), g(9.6))
    leaf(g(-9.6), g(-4.95))
    # The middle pair stands open, folded back along the drive.
    leaf(g(-3.85), g(-3.85, -4.0))
    leaf(g(3.85, -4.0), g(3.85))
    for u in (-9.9, 9.9):
        b.box('render', at(u, 1.9), (0.7, 4.4, 0.7), '#f4f2ea', yaw, skip=('bottom',))
        b.box('render', at(u, 4.2), (0.95, 0.2, 0.95), '#e2ddd0', yaw)
    # Guards' boxes with small dark roofs.
    for u in (-11.8, 11.8):
        p = g(u, 1.4)
        q = [(p[0] + e[0] * i * 0.95 + n[0] * j * 0.95, p[1] + e[1] * i * 0.95 + n[1] * j * 0.95) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
        for i, (r, t) in enumerate(zip(q, q[1:] + q[:1])):
            w = Wall(b, r, t, ground(*p))
            w.quad('brick', 0, w.length, -0.4, 1.0, 0, '#caa99b')
            for v in (0.0, w.length - 0.16):
                w.slab('wood', v, v + 0.16, 1.0, 2.5, 0.02, '#4a3026', -0.14)
        deck_roof(b, q, ground(*p) + 2.6, 0.8, 0.75, detail, '#5c5450')
        if detail == 0:
            solid.box('collision', (p[0], ground(*p) + 1.2, p[1]), (1.9, 2.6, 1.9), yaw=yaw)
    if detail < 2:
        w = Wall(b, g(-9.4, 0.12), g(-5.2, 0.12), y)
        board(w, w.length / 2, 1.7, 3.9, 0.9, 0.16, '#7c2418', [('narayanhiti', 0.32, '#ffffff'), ('narayanhitiEn', 0.22, '#f3d34a')], detail)


# ---------------------------------------------------------------- the Garden of Dreams, Kaiser Mahal
STUCCO, TRIM, SLATE = '#f3ecdc', '#e6dcc4', '#8e8f8c'
SUNK = -5.0
DREAM_GATE = (-4957.4, -2639.6)


def pavilion(b, solid, ground, x, z, face, detail, wide=8.6, deep=5.2, key=None, dome=False, y=None):
    """A small white temple front: steps, columns, a pediment, a shaded room behind."""
    c, sn = math.cos(face), math.sin(face)
    at = lambda u, v: (x + c * u + sn * v, z - sn * u + c * v)
    y = max(ground(*at(u, v)) for u in (-wide / 2, wide / 2) for v in (-deep / 2, deep / 2)) + 0.55 if y is None else y
    low = min(ground(*at(u, v)) for u in (-wide / 2, wide / 2) for v in (-deep / 2, deep / 2 + 1.5)) - 0.4
    q = [at(-wide / 2, deep / 2), at(wide / 2, deep / 2), at(wide / 2, -deep / 2), at(-wide / 2, -deep / 2)]
    for a, d in zip(q, q[1:] + q[:1]):
        Wall(b, a, d, y).quad('stone', 0, math.dist(a, d), low - y, 0, 0.12, '#c9c2b2')
    flat(b, 'stone', grown(q, 0.17), y, '#bdb8ac')
    high = 3.9
    # The room takes the back half; columns carry the front.
    room = [at(-wide / 2 + 0.3, 0.1), at(wide / 2 - 0.3, 0.1), at(wide / 2 - 0.3, -deep / 2 + 0.2), at(-wide / 2 + 0.3, -deep / 2 + 0.2)]
    for i, (a, d) in enumerate(zip(room, room[1:] + room[:1])):
        w = Wall(b, a, d, y)
        w.quad('render', 0, w.length, 0, high, 0, STUCCO)
        if i == 0:
            for u in ((0.5,) if wide < 6 else (0.2, 0.5, 0.8)):
                w.slab('render', w.length * u - 0.85, w.length * u + 0.85, 0, 2.75, 0.08, TRIM)
                w.arch('wood', w.length * u, 0.05, 1.3, 1.95, 0.1, '#4d3a2c')
        elif detail < 2:
            k = max(1, round(w.length / 2.6))
            for j in range(k):
                u = w.length * (j + 0.5) / k
                w.slab('render', u - 0.75, u + 0.75, 0.7, 2.9, 0.08, TRIM)
                w.arch('glass', u, 0.9, 1.1, 1.3, 0.1, GLASS)
        for u in (0.0, w.length - 0.4):
            w.slab('render', u, u + 0.4, 0, high, 0.1, TRIM)
    n = 6 if wide > 6 else 4
    for k in range(n):
        # In pairs, as on the Rana palaces.
        u = -wide / 2 + 0.55 + (wide - 1.1) * k / (n - 1)
        p = at(u, deep / 2 - 0.5)
        column(b, p[0], y, p[1], 0.24, high, detail, STUCCO, TRIM)
        if detail == 0:
            solid.box('collision', (p[0], y + 1.6, p[1]), (0.5, 3.2, 0.5), yaw=face)
    if detail < 2:
        # Chequered paving under the columns, a lamp on its chain, blocks cut in the corners.
        for i in range(int(wide / 0.6)):
            for j in range(int((deep / 2 - 0.2) / 0.6)):
                if (i + j) % 2:
                    u, v = -wide / 2 + 0.3 + i * 0.6, 0.15 + j * 0.6
                    flat(b, 'paint', [at(u, v), at(u + 0.6, v), at(u + 0.6, v + 0.6), at(u, v + 0.6)], y + 0.012, '#6d6f70')
        p = at(0, deep / 4)
        b.tube('metal', (p[0], y + high - 0.9, p[1]), 0.012, 0.012, 0.9, 4, '#2b3135')
        b.tube('lamp', (p[0], y + high - 1.25, p[1]), 0.11, 0.17, 0.36, 8, '#f4ecd2')
        for a, d in zip(room, room[1:] + room[:1]):
            w = Wall(b, a, d, y)
            for j in range(9):
                for u0 in (0.0, w.length - (0.62 if j % 2 else 0.42)):
                    w.slab('render', u0, u0 + (0.62 if j % 2 else 0.42), j * 0.43 + 0.02, j * 0.43 + 0.4, 0.14, STUCCO)
            w.slab('render', 0, w.length, 0, 0.34, 0.16, TRIM)
        # Leaves and panels of the doors, a fanlight over each.
        w = Wall(b, room[0], room[1], y)
        for u in ((0.5,) if wide < 6 else (0.2, 0.5, 0.8)):
            m = w.length * u
            for sg in (-1, 1):
                for h0, h1 in ((0.25, 0.95), (1.05, 1.85)):
                    w.slab('wood', m + sg * 0.32 - 0.22, m + sg * 0.32 + 0.22, h0, h1, 0.15, '#6b5340', 0.1)
                w.quad('metal', m + sg * 0.06 - 0.02, m + sg * 0.06 + 0.02, 0.9, 1.1, 0.17, '#c9a14a')
            for k in range(5):
                a = (k + 0.5) * math.pi / 5
                beam(b, 'wood', w.at(m, 2.02, 0.12), w.at(m + 0.6 * math.cos(a), 2.02 + 0.6 * math.sin(a), 0.12), 0.035, '#d8cdb4')
        # Urns over the corners.
        for sg in (-1, 1):
            p = at(sg * (wide / 2 - 0.1), deep / 2 - 0.1)
            urn(b, p[0], y + high + 0.7, p[1], 0.6, detail, STUCCO, planted=False)
    # Entablature, dentils, pediment, a low roof behind it.
    roof = grown(q, 0.35)
    for i, (a, d) in enumerate(zip(q, q[1:] + q[:1])):
        w = Wall(b, a, d, y + high)
        w.slab('render', -0.1, w.length + 0.1, 0, 0.45, 0.05, STUCCO)
        w.slab('render', -0.35, w.length + 0.35, 0.45, 0.7, 0.35, TRIM)
        if detail == 0:
            for j in range(int(w.length / 0.32)):
                w.slab('render', 0.05 + j * 0.32, 0.21 + j * 0.32, 0.3, 0.45, 0.2, TRIM)
        if i in (0, 2) and not dome:
            w.gable('render', 0.2, w.length - 0.2, 0.7, wide * 0.17, 0.05, STUCCO, TRIM, -0.3)
    b.face('render', [(p[0], y + high, p[1]) for p in q[::-1]], '#e2d9c4')
    if dome:
        for i, (a, d) in enumerate(zip(q, q[1:] + q[:1])):
            Wall(b, a, d, y + high + 0.7).slab('render', 0, math.dist(a, d), 0, 0.7, 0, STUCCO, -0.3)
        flat(b, 'render', q, y + high + 0.72, '#d9d0bc')
        lathe(b, 'render', x, z, [(1.9, y + high + 0.7), (1.9, y + high + 1.7), (2.1, y + high + 1.8), (1.8, y + high + 2.5), (1.2, y + high + 3.1), (0.4, y + high + 3.4), (0.14, y + high + 3.5), (0.05, y + high + 4.4)], (20, 12, 8)[detail], STUCCO)
    else:
        r = high + 0.72 + wide * 0.17
        ridge = [at(0, deep / 2), at(0, -deep / 2)]
        for sg in (-1, 1):
            f = [(*at(sg * (wide / 2 + 0.3), deep / 2),), (*at(sg * (wide / 2 + 0.3), -deep / 2),)]
            p = [(f[0][0], y + high + 0.7, f[0][1]), (f[1][0], y + high + 0.7, f[1][1]), (ridge[1][0], y + r, ridge[1][1]), (ridge[0][0], y + r, ridge[0][1])]
            b.face('tiles', p if sg > 0 else p[::-1], '#a08070')
    # Steps up the front.
    k = max(2, math.ceil((y - ground(*at(0, deep / 2 + 1))) / 0.17))
    for i in range(k):
        h = y - (y - ground(*at(0, deep / 2 + 1))) * (i + 0.0) / k
        p = at(0, deep / 2 + 0.17 + i * 0.32)
        b.box('stone', (p[0], h - 0.42, p[1]), (wide * 0.62, 0.8, 0.34), '#c9c2b2', face, skip=('bottom',))
    if key:
        w = Wall(b, q[0], q[1], y + high)
        w.write(key, w.length / 2, 0.08, 0.3, 0.09, '#8a7a56') if detail < 2 else None
    if detail == 0:
        solid.box('collision', (*at(0, -deep / 4)[:1], y + high / 2, at(0, -deep / 4)[1]), (wide - 0.6, high, deep / 2 - 0.1), yaw=face)
        solid.box('collision', (x, (y + low) / 2, z), (wide, y - low, deep), yaw=face)
        m = at(0, deep / 2 + k * 0.32 + 0.1)
        g = ground(*m)
        f = [at(-wide * 0.31, deep / 2 + k * 0.32 + 0.2), at(wide * 0.31, deep / 2 + k * 0.32 + 0.2), at(wide * 0.31, deep / 2), at(-wide * 0.31, deep / 2)]
        solid.face('collision', [(p[0], h, p[1]) for p, h in zip(f, (g - 0.05, g - 0.05, y, y))])
    return y


def basin(b, solid, ring, y, detail, deep=0.4, colour=STUCCO, water='glass'):
    """A pool with a rounded white rim standing a little over the paving."""
    if turn(ring) > 0:
        ring = ring[::-1]
    for a, d in zip(ring, ring[1:] + ring[:1]):
        if math.dist(a, d) < 0.02:
            continue
        w = Wall(b, a, d, y)
        w.quad('render', 0, w.length, -0.4, deep, 0.28, colour)
        v = Wall(b, d, a, y)
        v.quad('stone', 0, v.length, -0.3, deep, 0, '#9c978a')
        if detail == 0:
            Wall(solid, a, d, y).quad('collision', 0, math.dist(a, d), -0.4, deep, 0.28, '#ffffff')
    band(b, 'render', ring, -0.02, 0.32, y + deep, colour, True)
    flat(b, water, ring, y + deep - 0.16, GLASS)


def lilies(b, ring, y, n, detail, seed=0):
    """Round leaves on the water and a few pink flowers."""
    if detail:
        return
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    for k in range(n):
        p = (min(xs) + chance(seed, k) * (max(xs) - min(xs)), min(zs) + chance(k, seed, 3) * (max(zs) - min(zs)))
        if not inside(p, ring) or near_line(p, ring) < 0.35:
            continue
        r = 0.16 + 0.14 * chance(k, 4, seed)
        flat(b, 'foliage', [(p[0] + r * math.cos(a * math.tau / 7), p[1] + r * math.sin(a * math.tau / 7)) for a in range(7)], y + 0.015 + 0.004 * (k % 3), ('#4f8040', '#5f8f45', '#41713a')[k % 3])
        if k % 5 == 0:
            for a in range(6):
                t = a * math.tau / 6
                q = (p[0] + 0.05 * math.cos(t), p[1] + 0.05 * math.sin(t))
                s = (-math.sin(t) * 0.05, math.cos(t) * 0.05)
                b.face('foliage', [(p[0], y + 0.04, p[1]), (q[0] + s[0], y + 0.13, q[1] + s[1]), (p[0] + 0.14 * math.cos(t), y + 0.2, p[1] + 0.14 * math.sin(t)), (q[0] - s[0], y + 0.13, q[1] - s[1])], '#f0b4cc' if k % 2 else '#f6f0f0')


def bed(b, ring, ground, detail, seed, tones, tall=False, lift=0.03):
    """A flower bed: dark earth hidden by leaves and flowers, edged with a clipped border."""
    flat(b, 'lawn', ring, lambda x, z: ground(x, z) + lift, '#b8a878')
    if detail == 2:
        return
    edge = ring + ring[:1]
    for p, (ex, ez) in posts(edge, 0.5 if detail == 0 else 1.4):
        b.box('foliage', (p[0], ground(*p) + 0.13, p[1]), (0.52 if detail == 0 else 1.45, 0.3, 0.26), ('#3f6f2c', '#4a7d34')[int(p[0] * 2) % 2], math.atan2(-ez, ex), skip=('bottom',))
    if detail:
        return
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    n = int(area(ring) * 1.15)
    for k in range(n):
        p = (min(xs) + chance(seed, k) * (max(xs) - min(xs)), min(zs) + chance(k, seed, 9) * (max(zs) - min(zs)))
        if not inside(p, ring) or near_line(p, ring) < 0.45:
            continue
        h = ground(*p) + lift
        t = tones[int(chance(k, 2, seed) * len(tones)) % len(tones)]
        if k % 3 == 0:
            # Long arching leaves.
            for q in range(9):
                a, r = q * math.tau / 9 + k, 0.42 + 0.2 * chance(k, q)
                c, sn = math.cos(a), math.sin(a)
                e = (-sn * 0.03, c * 0.03)
                b.face('foliage', [(p[0], h, p[1]), (p[0] + c * r * 0.55 + e[0], h + 0.55, p[1] + sn * r * 0.55 + e[1]), (p[0] + c * r, h + 0.42, p[1] + sn * r), (p[0] + c * r * 0.55 - e[0], h + 0.55, p[1] + sn * r * 0.55 - e[1])], ('#4f8a3a', '#3f742e', '#6a9a48')[(q + k) % 3])
        if tall and k % 2:
            # Spikes of snapdragons.
            for q in range(4):
                a = q * 1.7 + k
                x, z = p[0] + 0.16 * math.cos(a), p[1] + 0.16 * math.sin(a)
                b.face('foliage', [(x - 0.015, h, z), (x + 0.015, h, z), (x, h + 0.5, z)], '#4a7d34')
                for i in range(6):
                    v = h + 0.32 + i * 0.075
                    g = (0.075 - i * 0.009)
                    b.face('foliage', [(x + g * math.cos(a + i + j * 2.1), v + 0.02 * j, z + g * math.sin(a + i + j * 2.1)) for j in range(3)], t[i % len(t)])
        else:
            flowers(b, p[0], h + 0.12, p[1], 0.4, t, 12, seed * 50 + k)


def dreams(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4945, -2664), 0.0, detail)
    segments = world.near((-5020, -2720, -4870, -2600), 20)
    s.segments = segments
    get = lambda i: outline_of('dreams', i)
    yard = [tuple(q) for q in get(85650618)]
    # ---- the sunken garden: a wall and a balustrade round the pit, steps down on all sides ----
    x0, z0, x1, z1 = -4956.8, -2678.2, -4930.6, -2648.6
    y = SUNK
    top = lambda p: max(ground(p[0] + dx, p[1] + dz) for dx in (-1.6, 0, 1.6) for dz in (-1.6, 0, 1.6))
    stairs = {'n': (-4942.0, 2.4), 's': (-4944.6, 2.4), 'w': (-2665.3, 2.6), 'e': (-2663.4, 2.2)}
    sides = [('s', (x0, z1), (x1, z1)), ('e', (x1, z1), (x1, z0)), ('n', (x1, z0), (x0, z0)), ('w', (x0, z0), (x0, z1))]
    for name, p, q in sides:
        L = math.dist(p, q)
        mid, half = stairs[name]
        u = (abs(mid - p[0]) if name in 'ns' else abs(mid - p[1]))
        n = max(2, round(L / 2.2))
        e = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
        out = (-e[1], e[0]) if ((p[0] + q[0]) / 2 - e[1] - (x0 + x1) / 2) ** 2 + ((p[1] + q[1]) / 2 + e[0] - (z0 + z1) / 2) ** 2 > ((p[0] + q[0]) / 2 - (x0 + x1) / 2) ** 2 + ((p[1] + q[1]) / 2 - (z0 + z1) / 2) ** 2 else (e[1], -e[0])
        spans = [(0.0, u - half), (u + half, L)]
        for a0, a1 in spans:
            if a1 - a0 < 0.4:
                continue
            k = max(1, round((a1 - a0) / 2.4))
            for i in range(k):
                a, c = mix(p, q, (a0 + (a1 - a0) * i / k) / L), mix(p, q, (a0 + (a1 - a0) * (i + 1) / k) / L)
                h = max(top(a), top(c)) + 0.04
                m = mix(a, c, 0.5)
                b.box('render', (m[0], (y + h) / 2 - 0.1, m[1]), (math.dist(a, c) + 0.02, h - y + 0.2, 0.42), STUCCO, math.atan2(-e[1], e[0]), skip=('bottom',))
                b.box('render', (m[0], h, m[1]), (math.dist(a, c) + 0.02, 0.12, 0.6), TRIM, math.atan2(-e[1], e[0]))
                if detail == 0:
                    solid.box('collision', (m[0], (y + h) / 2, m[1]), (math.dist(a, c), h - y + 0.4, 0.42), yaw=math.atan2(-e[1], e[0]))
            a, c = mix(p, q, a0 / L), mix(p, q, a1 / L)
            baluster_line(b, solid, [mix(a, c, i / k) for i in range(k + 1)], lambda x, z: top((x, z)) + 0.06, detail, STUCCO, 0.85)
        # The flight in the gap, between two plinths with balls and urns.
        m = mix(p, q, u / L)
        h = top((m[0] + out[0] * 0.8, m[1] + out[1] * 0.8))
        k = max(2, math.ceil((h - y) / 0.16))
        yaw = math.atan2(-e[1], e[0])
        for i in range(k):
            r = (m[0] + out[0] * (0.25 - i * 0.34), m[1] + out[1] * (0.25 - i * 0.34))
            hh = h - (h - y) * i / k
            b.box('stone', (r[0], (hh + y) / 2 - 0.1, r[1]), (half * 2 - 0.3, hh - y + 0.2, 0.36), '#a9a498', yaw, skip=('bottom',))
        for sg in (-1, 1):
            r = (m[0] + e[0] * sg * half, m[1] + e[1] * sg * half)
            b.box('render', (r[0], (y + h + 1.0) / 2, r[1]), (0.62, h + 1.0 - y, 0.62), STUCCO, yaw, skip=('bottom',))
            urn(b, r[0], h + 1.0, r[1], 0.9, detail, STUCCO, seed=sg + 3)
            t = (m[0] + e[0] * sg * half - out[0] * k * 0.33, m[1] + e[1] * sg * half - out[1] * k * 0.33)
            b.box('render', (t[0], y + 0.4, t[1]), (0.5, 0.9, 0.5), STUCCO, yaw, skip=('bottom',))
            if detail < 2:
                b.blob('render', (t[0], y + 1.1, t[1]), 0.27, STUCCO, squash=1.0)
                beam(b, 'render', (r[0], h + 0.55, r[1]), (t[0], y + 0.75, t[1]), 0.3, TRIM)
        if detail == 0:
            i0 = (m[0] + out[0] * 0.45, m[1] + out[1] * 0.45)
            i1 = (m[0] - out[0] * k * 0.34, m[1] - out[1] * k * 0.34)
            f = [(i0[0] + e[0] * half, h, i0[1] + e[1] * half), (i0[0] - e[0] * half, h, i0[1] - e[1] * half), (i1[0] - e[0] * half, y, i1[1] - e[1] * half), (i1[0] + e[0] * half, y, i1[1] + e[1] * half)]
            solid.face('collision', f)
            solid.face('collision', f[::-1])
    # Slate paving below and on the walks above; grass and beds where the map has them.
    walks = [o for o in PLACES['dreams'] if o['kind'] == 'line' and o['tags'].get('highway') in ('footway', 'steps') and inside(middle(o['p']), yard)]
    step = (1.2, 2.4, 4.8)[detail]
    beds = [get(i) for i in (1086378189, 1086378188, 1086378187, 1086378179, 1086378178, 1086378184, 1086378183, 1086378186)]
    lawns = [get(i) for i in (1086378171, 1086378170, 1086403562, 1086403564, 1086407919, 1086403565, 1086378182, 1086378192)]
    pond, round_, crescent = get(1086390790), get(1086390791), get(1086403548)
    halls = [get(194871303), get(194871302), get(220704659)]
    hub = (-4970.9, -2665.2)
    for i in range(math.floor(-5008 / step), math.ceil(-4883 / step)):
        for j in range(math.floor(-2705 / step), math.ceil(-2624 / step)):
            q = [(i * step, j * step), ((i + 1) * step, j * step), ((i + 1) * step, (j + 1) * step), (i * step, (j + 1) * step)]
            m = middle(q)
            if not all(inside(p, yard) for p in q) or clearance(m, segments) < step:
                continue
            pit = x0 < m[0] < x1 and z0 < m[1] < z1
            path = pit or min((near_line(m, w['p'], False) for w in walks), default=9) < 1.5 + step * 0.2
            if any(inside(m, r) for r in beds + lawns + halls + [pond, crescent]):
                continue
            if path:
                flat(b, 'stone', q, lambda x, z: ground(x, z) + 0.045, (SLATE, '#83847f', '#999a95')[(i * 7 + j * 5) % 3])
            elif m[0] > -4967 or math.dist(m, hub) > 27 or m[0] > hub[0]:
                flat(b, 'lawn', q, lambda x, z: ground(x, z) + 0.035, '#ffffff')
    for r in lawns:
        flat(b, 'lawn', r, lambda x, z: ground(x, z) + 0.06, '#e6f0d0')
    T = ((('#e58ab0', '#f0eee6'), ('#d8506a', '#e8445c')), (('#f0a21c', '#f3c23a'), ('#e8762a', '#d8322c')), (('#f0eee6', '#f6f2e6'), ('#b8a4dc', '#8a76c0')))
    for k, r in enumerate(beds):
        bed(b, r, ground, detail, 20 + k, T[k % 3], tall=k % 2 == 0)
    # ---- the long pool, the round one and the half-round one with the amphitheatre above it ----
    basin(b, solid, pond, y, detail, 0.42)
    lilies(b, pond, y + 0.27, 46, detail, 2)
    m = middle(pond)
    lathe(b, 'render', *m, [(0.55, y + 0.1), (0.4, y + 0.6), (0.18, y + 0.9), (0.16, y + 1.3), (0.8, y + 1.55), (0.85, y + 1.65), (0.1, y + 1.6), (0.1, y + 1.9), (0.42, y + 2.05), (0.45, y + 2.1), (0.05, y + 2.1)], (16, 10, 6)[detail], STUCCO)
    if detail == 0:
        for k in range(10):
            a = k * math.tau / 10
            pts = [(m[0] + r * math.cos(a), y + h, m[1] + r * math.sin(a)) for r, h in ((0.05, 2.1), (0.3, 2.55), (0.75, 2.3), (1.05, 0.4))]
            for p, q in zip(pts, pts[1:]):
                e = (-math.sin(a) * 0.02, math.cos(a) * 0.02)
                b.face('clear', [(p[0] - e[0], p[1], p[2] - e[1]), (p[0] + e[0], p[1], p[2] + e[1]), (q[0] + e[0], q[1], q[2] + e[1]), (q[0] - e[0], q[1], q[2] - e[1])], '#ffffff')
    h = ground(*middle(round_))
    basin(b, solid, round_, h, detail, 0.4)
    h = max(ground(*p) for p in crescent)
    basin(b, solid, crescent, h, detail, 0.34)
    lilies(b, crescent, h + 0.2, 26, detail, 5)
    # The amphitheatre: half rings of brick kerb in the grass, climbing away from the water.
    n = (26, 14, 7)[detail]
    rows = (9.4, 12.2, 15.0, 17.8, 20.6, 23.4, 26.2)
    lift = lambda k: h + 0.05 + 0.3 * k
    for k, r in enumerate(rows):
        for i in range(n):
            a0, a1 = math.radians(98) + math.radians(164) * i / n, math.radians(98) + math.radians(164) * (i + 1) / n
            p, q = (hub[0] + r * math.cos(a0), hub[1] + r * math.sin(a0)), (hub[0] + r * math.cos(a1), hub[1] + r * math.sin(a1))
            if not (inside(p, yard) and inside(q, yard)) or any(inside(p, v) or inside(q, v) for v in halls):
                continue
            yy = max(lift(k), ground(*mix(p, q, 0.5)) + 0.04)
            w = Wall(b, p, q, 0)
            if (hub[0] - p[0]) * w.n[0] + (hub[1] - p[1]) * w.n[1] < 0:
                w = Wall(b, q, p, 0)
            aisle = abs((a0 + a1) / 2 - math.pi) < 0.07
            w.slab('stone', 0, w.length, min(ground(*p), ground(*q)) - 0.3, yy + 0.1, 0.02, '#b8b2a4' if aisle else '#b98a74', -0.3)
            r1 = rows[k + 1] if k + 1 < len(rows) else r + 2.4
            p1, q1 = (hub[0] + r1 * math.cos(a0), hub[1] + r1 * math.sin(a0)), (hub[0] + r1 * math.cos(a1), hub[1] + r1 * math.sin(a1))
            flat(b, 'stone' if aisle else 'lawn', [p, q, q1, p1], yy + 0.06, '#b8b2a4' if aisle else '#eef4dc')
            if detail == 0:
                f = [(v[0], yy + 0.06, v[1]) for v in (p, q, q1, p1)]
                solid.face('collision', f)
                solid.face('collision', f[::-1])
    # ---- pavilions: the round one above the amphitheatre, the great one to the east, two more ----
    rx, rz = hub[0] - 22.0, hub[1] - 0.4
    yy = max(lift(5) + 0.9, ground(rx, rz) + 0.8)
    rotunda(b, solid, ground, rx, rz, yy, detail)
    pavilion(b, solid, ground, -4917.2, -2663.2, -math.pi / 2, detail, 11.0, 7.4, 'cafe', True)
    pavilion(b, solid, ground, -4973.6, -2648.4, math.pi, detail, 6.2, 7.6, 'basanta')
    pavilion(b, solid, ground, -4942.0, -2693.2, 0.0, detail, 7.8, 5.0, 'barkha')
    # The cafe's long wing, its tables under white umbrellas.
    w = halls[2]
    o = Block(s, off_road(w, segments), 1, 3.7, 'render', STUCCO, plinth=0.3)
    for v in o.walls:
        k = max(1, round(v.length / 2.7))
        for i in range(k):
            if v.length > 2.4:
                u = v.length * (i + 0.5) / k
                v.slab('paint', u - 0.8, u + 0.8, 0, 2.95, 0.08, TRIM)
                v.arch('glass', u, 0.1, 1.2, 2.1, 0.1, GLASS)
        v.slab('render', -0.3, v.length + 0.3, 3.45, 3.7, 0.3, TRIM)
    baluster_line(b, solid, o.ring + o.ring[:1], o.y + 3.7, detail, STUCCO, 0.8, hard=False)
    if detail < 2:
        for i, p in enumerate(((-4922, -2645.5), (-4917.8, -2646.8), (-4912.5, -2647.6), (-4907, -2648.4), (-4905.5, -2653.6), (-4905.2, -2659))):
            h = ground(*p)
            lathe(b, 'cloth', *p, [(1.5, h + 2.25), (0.05, h + 2.9)], 8, '#f4f0e4')
            b.tube('wood', (p[0], h, p[1]), 0.03, 0.03, 2.8, 5, '#8a5a3c')
            b.tube('metal', (p[0], h + 0.7, p[1]), 0.5, 0.5, 0.04, 10, '#f0eee8')
            for a in range(3):
                q = (p[0] + 0.95 * math.cos(a * 2.1 + i), p[1] + 0.95 * math.sin(a * 2.1 + i))
                b.box('metal', (q[0], h + 0.43, q[1]), (0.4, 0.04, 0.4), '#f0eee8', -a * 2.1 - i)
                b.box('metal', (q[0] + 0.18 * math.cos(a * 2.1 + i), h + 0.68, q[1] + 0.18 * math.sin(a * 2.1 + i)), (0.04, 0.5, 0.4), '#f0eee8', -a * 2.1 - i)
            if detail == 0:
                solid.box('collision', (p[0], h + 0.5, p[1]), (0.7, 1, 0.7))
    # ---- the pergola on the south side, over a bench at the head of the steps ----
    for px, pz, wide in ((-4944.6, -2643.6, 9.0), (-4927.4, -2684.2, 8.0)):
        h = ground(px, pz)
        for i in (-1, 0, 1):
            for v in (-1.3, 1.3):
                p = (px + i * wide / 2, pz + v)
                column(b, p[0], h, p[1], 0.17, 2.75, detail, STUCCO, TRIM)
                if detail == 0:
                    solid.box('collision', (p[0], h + 1.2, p[1]), (0.4, 2.4, 0.4))
        for v in (-1.3, 1.3):
            b.box('wood', (px, h + 2.86, pz + v), (wide + 1.4, 0.2, 0.16), '#4d4038')
        for k in range(int(wide / 0.55) if detail == 0 else 5 if detail == 1 else 0):
            u = px - wide / 2 - 0.4 + k * (0.55 if detail == 0 else wide / 5)
            b.box('wood', (u, h + 3.02, pz), (0.09, 0.14, 3.7), '#5c4c40')
        if detail == 0:
            for k in range(90):
                p = (px + (chance(k, 3) - 0.5) * wide, h + 3.0 + 0.25 * chance(k, 5), pz + (chance(k, 7) - 0.5) * 3.4)
                if k % 2:
                    flowers(b, p[0], p[1] - 0.2, p[2], 0.3, ('#c878c0', '#d890d0'), 8, k)
                else:
                    for q in range(14):
                        a = chance(k, q) * math.tau
                        r = 0.55 * math.sqrt(chance(q, k, 2))
                        x, z, h2 = p[0] + r * math.cos(a), p[2] + r * math.sin(a), p[1] - 0.05 - 0.35 * chance(q, k, 4) ** 2
                        b.face('foliage', [(x - 0.13, h2, z), (x, h2 + 0.07, z - 0.08 - 0.05 * math.sin(a)), (x + 0.15, h2 - 0.03, z + 0.03), (x, h2 - 0.05, z + 0.1)], ('#4a7d34', '#3a6a2a', '#5c8f40')[q % 3])
        bench(b, solid, px, h, pz - 0.7 if pz > -2660 else pz + 0.7, math.pi if pz > -2660 else 0.0, detail, '#f4f2ea', 2.2)
    # ---- the maze of clipped hedges, urns on plinths, benches, white lamps ----
    for o in PLACES['dreams']:
        if o['tags'].get('barrier') == 'hedge' and o['kind'] == 'line':
            mz = middle(o['p'])
            maze = -4969 < mz[0] < -4957.7 and mz[1] < -2676
            if maze or detail < 2:
                for a, c in zip(o['p'], o['p'][1:]):
                    if any(x0 - 0.3 < p[0] < x1 + 0.3 and z0 - 0.3 < p[1] < z1 + 0.3 for p in (a, c)) and not maze:
                        continue
                    hedge(b, a, c, ground, detail, segments, 0.75 if maze else 0.6, '#3a6a2a')
    if detail == 0:
        solid.box('collision', (-4962.3, ground(-4962.3, -2682) + 0.35, -2682), (9.6, 0.7, 9.0))
    for i, p in enumerate(((-4959.5, -2658.4), (-4959.5, -2672.0), (-4966.0, -2658.6), (-4966.0, -2672.0), (-4921.0, -2653), (-4921.0, -2674), (-4934, -2645.0), (-4951.5, -2645.6), (-4935, -2684), (-4950, -2685.6), (-4981, -2653), (-4982, -2677))):
        h = ground(*p)
        b.box('render', (p[0], h + 0.4, p[1]), (0.7, 1.0, 0.7), STUCCO, 0, skip=('bottom',))
        b.box('render', (p[0], h + 0.95, p[1]), (0.86, 0.12, 0.86), TRIM)
        urn(b, p[0], h + 1.0, p[1], 1.0, detail, STUCCO, seed=i)
        if detail == 0:
            solid.box('collision', (p[0], h + 0.7, p[1]), (0.75, 1.6, 0.75))
    # Obelisks at the corners of the pit.
    for p in ((x0 - 0.2, z0 - 0.2), (x1 + 0.2, z0 - 0.2), (x0 - 0.2, z1 + 0.2), (x1 + 0.2, z1 + 0.2)):
        h = top(p)
        b.box('render', (p[0], h + 0.7, p[1]), (0.9, 1.6, 0.9), STUCCO, skip=('bottom',))
        b.box('render', (p[0], h + 1.55, p[1]), (1.1, 0.14, 1.1), TRIM)
        b.tube('render', (p[0], h + 1.6, p[1]), 0.42, 0.2, 2.1, 4, STUCCO)
        b.blob('render', (p[0], h + 3.9, p[1]), 0.24, TRIM, squash=1.0)
    for i, (x, z, a) in enumerate(((-4959.2, -2675.6, math.pi / 2), (-4959.0, -2654.8, math.pi / 2), (-4949.5, -2641.0, math.pi), (-4938, -2690.5, 0), (-4951, -2690.8, 0), (-4922.2, -2648.4, -math.pi / 2), (-4943.3, -2675.8, 0), (-4943.3, -2651.0, math.pi))):
        if not any(inside((x, z), r) for r in beds):
            bench(b, solid, x, ground(x, z), z, a, detail, '#f4f2ea', 1.8)
    for p in ((-4958.6, -2646.4), (-4958.0, -2689.0), (-4921.4, -2690.4), (-4919.6, -2642.6), (-4979.8, -2664.4), (-4932.0, -2689.4), (-4990, -2649), (-4991, -2683)):
        lamp(b, solid, p[0], ground(*p), p[1], detail, 2.9, '#2b3135')
    # Palms and flowering trees; the wall, the gate on Tridevi Marg, ivy down the wall.
    for i, p in enumerate(((-4927.0, -2646.0), (-4953.5, -2682.0), (-4933.0, -2681.6), (-4985.0, -2690.6))):
        palm(b, solid, p[0], ground(*p), p[1], 6.4 + i % 3, detail, i)
    busy = lambda p: near_line(p, yard) < 2 or min(near_line(p, w['p'], False) for w in walks) < 2.4 or x0 - 2.5 < p[0] < x1 + 2.5 and z0 - 2.5 < p[1] < z1 + 2.5 or any(inside(p, r) or near_line(p, r) < 3 for r in halls + [crescent]) or math.dist(p, hub) < 29 and p[0] < hub[0] + 3 or math.dist(p, (-4942, -2693.2)) < 6 or -4969 < p[0] < -4956 and p[1] < -2676 or math.dist(p, (-4973.6, -2648.4)) < 7
    trees_in(s, lists, yard, segments, 34, 31, busy, (1.0, 1.6), 5.0, 1.6)
    gx, gz = DREAM_GATE
    runs = compound(s, yard, segments, [(gx, gz + 1.5, 3.4)], [], detail, 3.0, 'render', STUCCO, TRIM)
    if detail == 0:
        for i, (p, q) in enumerate(runs):
            d = Wall(b, p, q, 0)
            for sg in (1, -1):
                if chance(i, sg, 8) > 0.45 and d.length > 1.6:
                    # Over the street side and the garden side in turn.
                    v = d if sg > 0 else Wall(b, q, p, 0)
                    r = mix(p, q, 0.5)
                    creeper(b, r[0], max(ground(*p), ground(*q)) + 3.05, r[1], v, min(2.6, d.length), 0.8 + 0.8 * chance(i, 5), i * 7 + sg, bloom=i % 4 == 1)
    apron(b, (gx, gz, 1.0, 0.16, 3.0), ground, segments, (-0.16, 1.0), detail)
    dream_gate(b, solid, ground, gx, gz, detail)
    return b


def rotunda(b, solid, ground, x, z, y, detail):
    """Eight columns in a ring under a heavy round cornice, open to the sky, on a drum of steps."""
    n = (28, 16, 8)[detail]
    low = min(ground(x + 4 * dx, z + 4 * dz) for dx in (-1, 0, 1) for dz in (-1, 0, 1)) - 0.5
    lathe(b, 'render', x, z, [(3.9, low), (3.9, y - 0.12), (4.05, y - 0.12), (4.05, y)], n, STUCCO)
    flat(b, 'stone', [(x + 4.05 * math.cos(k * math.tau / n), z + 4.05 * math.sin(k * math.tau / n)) for k in range(n)], y, '#bdb8ac')
    for k in range(10):
        a = (k + 0.5) * math.tau / 10
        p = (x + 3.1 * math.cos(a), z + 3.1 * math.sin(a))
        column(b, p[0], y, p[1], 0.26, 3.5, detail, STUCCO, TRIM)
        if detail == 0:
            solid.box('collision', (p[0], y + 1.5, p[1]), (0.5, 3, 0.5))
    lathe(b, 'render', x, z, [(3.4, y + 3.45), (3.4, y + 3.9), (3.75, y + 4.0), (3.75, y + 4.25), (3.45, y + 4.3), (3.45, y + 4.75), (3.0, y + 4.75), (2.8, y + 3.45), (3.4, y + 3.45)], n, STUCCO)
    # Steps toward the garden, east, with curved cheeks.
    k = max(3, math.ceil((y - ground(x + 5.5, z)) / 0.17))
    drop = y - ground(x + 4 + k * 0.32, z)
    for i in range(k):
        h = y - drop * i / k
        b.box('stone', (x + 4.0 + i * 0.32, h - 0.5, z), (0.36, 1.0, 2.6), '#c9c2b2', skip=('bottom',))
    for sg in (-1, 1):
        beam(b, 'render', (x + 3.8, y + 0.25, z + sg * 1.55), (x + 4 + k * 0.32, y - drop + 0.3, z + sg * 1.55), 0.42, STUCCO)
    if detail == 0:
        solid.tube('collision', (x, low, z), 4.0, 4.0, y - low, 14)
        f = [(x + 3.8, y, z - 1.3), (x + 3.8, y, z + 1.3), (x + 4.2 + k * 0.32, y - drop - 0.05, z + 1.3), (x + 4.2 + k * 0.32, y - drop - 0.05, z - 1.3)]
        solid.face('collision', f)
        solid.face('collision', f[::-1])
        for a in (1.2, 2.2, 3.14, 4.1, 5.1):
            bench(b, solid, x + 2.2 * math.cos(a), y, z + 2.2 * math.sin(a), math.atan2(-math.cos(a), -math.sin(a)), detail, '#f4f2ea', 1.3)


def dream_gate(b, solid, ground, x, z, detail):
    """The way in from Tridevi Marg: an arch with paired pilasters, a pediment and a ticket window."""
    y, sn = ground(x, z), 0.16
    s = Site(b, solid, ground, (x, z), sn, detail)
    for face in (0, 1):
        a, c = (s.p(-4.6, 0.6), s.p(4.6, 0.6)) if face == 0 else (s.p(4.6, -0.6), s.p(-4.6, -0.6))
        w = Wall(b, a, c, y)
        for u0, u1 in ((0, 3.1), (6.1, 9.2)):
            w.quad('render', u0, u1, -0.4, 4.3, 0, STUCCO)
            for u in (u0 + 0.15, u1 - 0.55):
                w.slab('render', u, u + 0.4, -0.4, 4.1, 0.14, TRIM)
            w.arch('stone', (u0 + u1) / 2, 0.9, 0.9, 1.5, 0.03, '#d6ccb4')
        # The wall over the arch, with a round cut in it.
        n = 10
        for k in range(n):
            a0, a1 = k * math.pi / n, (k + 1) * math.pi / n
            p0, p1 = (4.6 + 1.5 * math.cos(a0), 2.6 + 1.5 * math.sin(a0)), (4.6 + 1.5 * math.cos(a1), 2.6 + 1.5 * math.sin(a1))
            b.face('render', [w.at(p1[0], p1[1]), w.at(p0[0], p0[1]), w.at(p0[0], 4.3), w.at(p1[0], 4.3)], STUCCO)
        w.slab('render', -0.2, 9.4, 4.3, 4.6, 0.3, TRIM)
        w.slab('render', 0, 9.2, 4.6, 5.5, 0.0, STUCCO, -0.6)
        w.gable('render', 2.4, 6.8, 5.6, 1.2, 0.06, STUCCO, TRIM, -0.5)
        if detail < 2:
            # Its name on a panel that stands clear of the cornice below it.
            board(w, 4.6, 4.7, 5.6, 0.66, 0.56, '#f1ece0', [('dreamsEn', 0.42, '#7a5a26')], detail)
            # Courses cut in the piers, half columns, a keystone, a ring moulding round the arch.
            for u0, u1 in ((0, 3.1), (6.1, 9.2)):
                for h in (0.55, 1.05, 1.55, 2.05, 2.55, 3.05):
                    w.quad('paint', u0 + 0.6, u1 - 0.6, h, h + 0.04, 0.02, '#c9bda2')
                w.slab('render', u0 - 0.05, u1 + 0.05, -0.4, 0.42, 0.2, TRIM)
                w.slab('render', u0, u1, 3.72, 3.9, 0.2, TRIM)
            for k in range(14):
                a0, a1 = k * math.pi / 14, (k + 1) * math.pi / 14
                f = lambda r, a, o: w.at(4.6 + r * math.cos(a), 2.6 + r * math.sin(a), o)
                b.face('render', [f(1.5, a0, 0.12), f(1.82, a0, 0.12), f(1.82, a1, 0.12), f(1.5, a1, 0.12)], TRIM)
                b.face('render', [f(1.82, a0, 0.12), f(1.82, a0, 0), f(1.82, a1, 0), f(1.82, a1, 0.12)], TRIM)
            w.slab('render', 4.36, 4.84, 3.95, 4.4, 0.3, STUCCO)
            for u in (0.36, 2.75, 6.45, 8.84):
                p = w.at(u, 0, 0.32)
                column(b, p[0], y + 0.42, p[2], 0.17, 3.4, detail, STUCCO, TRIM)
            for u in (0.4, 8.8):
                p = w.at(u, 4.6, -0.3)
                if face == 0:
                    urn(b, p[0], p[1], p[2], 0.85, detail, STUCCO, seed=int(u))
            # Lanterns on brackets beside the way in.
            for u in (2.3, 6.9):
                p, q = w.at(u, 3.0, 0.42), w.at(u, 3.2, 0.0)
                beam(b, 'metal', q, (p[0], p[1] + 0.3, p[2]), 0.05, '#2b3135')
                b.tube('lamp', (p[0], p[1] - 0.16, p[2]), 0.1, 0.14, 0.34, 6, '#f4ecd2')
                b.tube('metal', (p[0], p[1] + 0.18, p[2]), 0.18, 0.02, 0.16, 6, '#2b3135')
            # A wreath in the pediment.
            for k in range(16):
                a0, a1 = k * math.tau / 16, (k + 1) * math.tau / 16
                f = lambda r, a: w.at(4.6 + r * math.cos(a), 6.02 + r * math.sin(a), 0.14)
                b.face('render', [f(0.2, a0), f(0.3, a0), f(0.3, a1), f(0.2, a1)], TRIM)
    for u in (-1.5, 1.5):
        v = Wall(b, s.p(u, 0.6), s.p(u, -0.6), y) if u < 0 else Wall(b, s.p(u, -0.6), s.p(u, 0.6), y)
        for t in (v, Wall(b, v.at(v.length, 0)[::2], v.a, y)):
            t.quad('render', 0, t.length, -0.4, 2.7, 0, TRIM)
        if detail == 0:
            for k in range(6):
                p = s.p(u * 0.95, -0.7 - k * 0.22)
                b.box('metal', (p[0], y + 1.3, p[1]), (0.04, 2.5, 0.04), '#2b3135', -sn)
    for u in (-3.05, 3.05):
        if detail == 0:
            solid.box('collision', (*s.p(u, 0)[:1], y + 2, s.p(u, 0)[1]), (3.1, 5, 1.2), yaw=-sn)
    p = s.p(3.3, 1.6)
    if detail < 2:
        b.box('render', (p[0], y + 0.5, p[1]), (1.4, 1.1, 0.5), TRIM, -sn, skip=('bottom',))


# The office blocks and lodges round the great lawn and behind the palace, in its own pink. The map has some
# 160 more buildings further back, staff quarters: those stay ordinary houses.
ANNEXES = (906707009, 206868357, 206868372, 206868375, 206868378, 206868417, 497594155, 906707011, 206879403, 167705507, 167705512, 206868380, 206868401, 906695061, 906707010, 908307081, 909134562, 680355303)


def clears(name):
    if name == 'dreams':
        return [[list(p) for p in outline_of('dreams', 85650618)]]
    ids = (PALACE, STATE) + WINGS + ANNEXES + (239546404, 680355308)
    return [[list(p) for p in outline_of(name, i)] for i in ids] + [[list(p) for p in outline_of(name, i)] for i in (199309172, 167705509, 802349380)]


def grounds(name):
    if name == 'dreams':
        return [[list(p) for p in outline_of('dreams', 85650618)]]
    return [[list(p) for p in outline_of(name, 24758025)]]


def drives(name):
    if name == 'dreams':
        return [mouth(DREAM_GATE[0], DREAM_GATE[1], 1.0, 0.16, 3.0, 5)]
    return [mouth(NARA_GATE[0] - 3.5, NARA_GATE[1] + 1.4, 0.99, 0.14, 9.0, 12)]


SITES = [('narayanhiti', narayanhiti, [-4880, -3100, -4235, -2572]), ('dreams', dreams, [-5008, -2705, -4883, -2624])]
