# Padma Kanya Multiple Campus, Bagbazar.
#
# Measured: every outline, the drive and the boundary from OpenStreetMap (campus.json); floors as mapped.
# From photos (CREDITS.md): the long ochre front with its orange piers, the strip of white windows under
# the first eave, the dark eaves, the raised middle with the name in red, the round hedge before it.
# ESTIMATED: heights, the backs, the lesser buildings' windows, the wall and its colours, and the GATE,
# which stands in no photo found: only its place is mapped.
import math
import campus
from campus import CREAM, Block, along, board, compound, drive, gateway, hedge, minors, mix2, mouth, off_road, painted, panes, porch
from common import Build, clearance, inside
from facade import GLASS, Site, flag, flowers, lawn, norfolk, tree

OCHRE, PIER, EAVE, WHITE = '#e6b14c', '#c4542c', '#4a3b35', '#f0eee6'
# x, z, the way it runs, how wide the way is.
GATE = (-4359.2, -1741.6, 1.0, 0.09, 5.8)
MAIN = 221752142


def ochre(o, detail, bay=3.4, eave=1.1, skip=()):
    """Ochre plaster, orange piers, white windows with small panes, a dark eave at the roof."""
    for w in o.walls:
        if w.length < 1.4:
            continue
        n = max(1, round((w.length - 0.4) / bay))
        step = (w.length - 0.4) / n
        w.quad('render', 0, w.length, 0, 0.7, 0.03, '#a8482a')
        for f in range(o.floors):
            y = f * o.rise
            w.slab('render', -0.05, w.length + 0.05, y + o.rise - 0.22, y + o.rise - 0.04, 0.08, '#d59a38')
            if detail == 2:
                if w.length > 3:
                    w.quad('glass', 0.9, w.length - 0.9, y + 1.0, y + 2.4, 0.05, GLASS)
                continue
            for k in range(n):
                u = 0.2 + (k + 0.5) * step
                if step < 1.8 or any(w is q and a < u < c and lo <= f < hi for q, a, c, lo, hi in skip):
                    continue
                panes(w, u, y + 0.95, min(1.7, step - 0.8), 1.5, detail, 2, WHITE, sill=CREAM)
        if detail < 2:
            for k in range(n + 1):
                u = min(w.length - 0.17, max(0.17, 0.2 + k * step))
                if not any(w is q and a < u < c for q, a, c, lo, hi in skip):
                    w.slab('render', u - 0.16, u + 0.16, min(0, o.low), o.high, 0.14, PIER)
        w.slab('wood', -eave * 0.7, w.length + eave * 0.7, o.high - 0.1, o.high + 0.14, eave, EAVE, -0.1)


def kanya(detail, ground, solid, data, world, lists):
    b = Build()
    s = Site(b, solid, ground, (-4356, -1775), 0.05, detail)
    segments = world.near((-4410, -1910, -4255, -1725), 20)
    s.segments = segments
    yard = [tuple(q) for q in campus.ring('padmakanya', 221752139)['p'][:-1]]
    plans = []
    def block(ident, *a, **k):
        p = off_road(campus.ring('padmakanya', ident)['p'][:-1], segments, 1.5)
        plans.append(p)
        return Block(s, p, *a, **k)
    # ---- the great front: two floors, a floor of windows from end to end, an eave, and a floor above ----
    o = block(MAIN, 4, 3.5, 'render', OCHRE)
    front = max((w for w in o.walls if w.n[1] > 0.9), key=lambda w: w.length)
    fronts = [w for w in o.walls if w.n[1] > 0.9 and w.length > 8]
    # The outline steps out in the middle: that is where the raised part stands.
    step = min((w for w in o.walls if w.n[1] > 0.9 and 6 < w.length < 14), key=lambda w: w.length, default=front)
    ochre(o, detail, skip=[(w, 0, w.length, 2, 3) for w in fronts] + [(step, 0, step.length, 0, 4)])
    for w in fronts:
        if w is step:
            continue
        # The third floor: white frames side by side the whole way, under the first dark eave.
        y = 2 * o.rise
        w.slab('render', 0.1, w.length - 0.1, y + 0.55, y + 0.8, 0.3, CREAM)
        if detail == 2:
            w.quad('glass', 0.4, w.length - 0.4, y + 0.8, y + 2.6, 0.1, GLASS)
        else:
            n = max(1, round(w.length / 2.6))
            for k in range(n):
                panes(w, (k + 0.5) * w.length / n, y + 0.8, w.length / n - 0.2, 1.8, detail, 4, WHITE, out=0.18, transom=0.62)
        w.slab('wood', -0.4, w.length + 0.4, y + 2.95, y + 3.15, 1.2, EAVE)
    w, L = step, step.length
    tall = o.high + 1.6
    w.slab('render', 0, L, 0, tall, 0.9, OCHRE, -6)
    for u in (0.0, L - 0.5):
        w.slab('render', u, u + 0.5, 0, tall, 1.06, PIER)
    w.slab('wood', -1.3, L + 1.3, tall, tall + 0.3, 2.1, EAVE, -7)
    w.slab('wood', -0.7, L + 0.7, tall + 0.3, tall + 0.7, 1.4, '#5a4840', -6.4)
    if detail < 2:
        for k in range(3):
            panes(w, 1.1 + (k + 0.5) * (L - 2.2) / 3, 2 * o.rise + 0.4, (L - 2.2) / 3 - 0.15, 2.4, detail, 3, WHITE, out=0.98, transom=0.62)
    board(w, L / 2, 3 * o.rise + 0.5, L - 1.4, 1.1, 1.05, '#ead9a4', [('padmaNe', 0.7, '#7c2418')], detail)
    board(w, L / 2, 1.62 * o.rise, L - 1.2, 1.15, 1.05, OCHRE, [('padma', 1.0, '#c0231c')], detail)
    porch(o, w, 0.4, L - 0.4, 3.0, 3.4, '#d9c48c', 2, 0.6, None, post=OCHRE)
    o.roof(81, 3, 2)
    # ---- the other blocks ----
    for ident, floors, rise, seed in ((221752141, 4, 3.4, 82), (221752140, 2, 3.4, 83), (221752150, 2, 3.2, 84), (221752149, 1, 3.4, 85), (221752156, 4, 3.2, 86)):
        o = block(ident, floors, rise, 'render', OCHRE)
        d = o.facing(-4338, -1812, 5)
        L = d.length
        ochre(o, detail, skip=[(d, L / 2 - 1.9, L / 2 + 1.9, 0, 1)])
        o.roof(seed, 2, 1, cabin=floors > 1)
        porch(o, d, L / 2 - 1.8, L / 2 + 1.8, 2.7, 1.8, '#d9c48c', 2, 0.35, None, post=OCHRE)
        if ident == 221752141:
            board(d, L / 2, 3.35, min(L - 1, 9), 0.85, 0.5, '#7c2418', [('padmaEn', 0.5, '#ffffff')], detail)
        if ident == 221752140:
            board(d, L / 2, 3.2, min(L - 1, 4), 0.75, 0.5, '#7c2418', [('library', 0.45, '#ffffff')], detail)
    # ---- the round garden before the front, with the campus's name standing in it ----
    free = lambda p, m: inside(p, yard) and (math.dist(p, ISLAND[:2]) < 5 or campus.seg(p, LOOP) > 2.4) and clearance(p, segments) > m and not any(inside(p, q) or min(math.dist(p, v) for v in q) < 1.2 for q in plans)
    cx, cz, r = ISLAND
    n = 22
    ring = [(cx + r * math.cos(k * math.tau / n), cz + r * math.sin(k * math.tau / n)) for k in range(n)]
    lawn(b, ring, ground, segments, clearance, detail, 1.6, -0.4)
    for a, c in zip(ring, ring[1:] + ring[:1]):
        if clearance(mix2(a, c, 0.5), segments) > 0.8:
            hedge(b, a, c, ground, detail, segments, 0.95, '#2f5a26')
    if detail == 0:
        for k in range(7):
            a = k * math.tau / 7
            x, z = cx + (r - 1.9) * math.cos(a), cz + (r - 1.9) * math.sin(a)
            if free((x, z), 1):
                flowers(b, x, ground(x, z), z, 0.7, ('#e58ab0', '#f2c24a', '#d8506a', '#f0eee6'), 16, k)
        norfolk(b, cx, ground(cx, cz - 1.5), cz - 1.5, 6.5, detail, seed=3)
        solid.box('collision', (cx, ground(cx, cz) + 1, cz - 1.5), (0.4, 2, 0.4))
    campus.standing(b, solid, ground, cx, cz + 1.2, 0.05, 6.2, 1.5, '#7c2418', [('padmaNe', 0.62, '#ffffff'), ('padmaEn', 0.34, '#f3d34a')], detail, 0.9)
    drive(b, LOOP, 1.9, ground, segments, detail, dashes=False)
    # Lawns either side, and the tall dark trees that frame the front.
    lawn(b, yard, ground, segments, lambda p, q: min(clearance(p, q), campus.seg(p, LOOP) - 1.9) if not any(inside(p, v) or min(math.dist(p, x) for x in v) < 1.5 for v in plans) else -9, detail, 3.0, 0.9)
    for x, z in ((-4392, -1766), (-4385, -1756), (-4312, -1752), (-4302, -1762), (-4298, -1778), (-4300, -1800), (-4310, -1812)):
        if free((x, z), 2.5):
            norfolk(b, x, ground(x, z), z, 11 + (x * 7 % 4), detail, seed=int(x + z))
            if detail == 0:
                solid.box('collision', (x, ground(x, z) + 1.2, z), (0.45, 2.4, 0.45))
    for k in range(16):
        x, z = -4392 + (k * 37) % 120, -1888 + (k * 53) % 70
        if free((x, z), 3) and min((campus.seg((x, z), q + q[:1]) for q in plans), default=9) > 2.6:
            tree(s, lists, x, z, 1.1)
    p = (-4344.5, -1764.5)
    if free(p, 0.8):
        flag(b, *p, ground(*p), 11, detail)
    # ---- the wall and the gate ----
    gx, gz, ex, ez, wide = GATE
    gateway(s, (gx, gz), (ex, ez), wide, segments, detail, 'render', 4.4, ('padmaNe', 'padmaEn'), OCHRE, '#7c2418', '#2d6a45')
    runs = compound(s, yard, segments, [(gx, gz, wide / 2 + 1.1)], plans + [p for _, p, _ in minors('padmakanya')], detail, 1.9, 'render', OCHRE, '#a8482a', rail='#2d6a45')
    painted(s, runs, (gx + 11, gz + 1), 'padmaEn', 0.6, '#7c2418', detail)
    painted(s, runs, (gx - 11, gz - 1), 'padmaNe', 0.62, '#7c2418', detail)
    return b


ISLAND = (-4371.0, -1758.0, 5.2)
# The way round the garden, off the lane that comes in at the gate.
LOOP = [(-4353.5, -1756.5)] + [(ISLAND[0] + 7.7 * math.cos(k * math.tau / 14), ISLAND[1] + 7.7 * math.sin(k * math.tau / 14)) for k in range(15)]
campus.BUILDINGS['padmakanya'] = ('padmakanya', (MAIN, 221752141, 221752140, 221752150, 221752149, 221752156))
campus.GROUNDS['padmakanya'] = 221752139
SITES = [('padmakanya', kanya, [-4402, -1903, -4262, -1732])]


def drives(name):
    return [mouth(*GATE)] + along([(*p, 1.9) for p in LOOP]) + [[[round(ISLAND[0] + (ISLAND[2] + 0.6) * math.cos(k * math.tau / 12), 2), round(ISLAND[1] + (ISLAND[2] + 0.6) * math.sin(k * math.tau / 12), 2)] for k in range(12)]]
