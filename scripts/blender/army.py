# The Nepali Army's headquarters at Bhadrakali (the "White House") and the Bhadrakali temple beside it.
#
# Measured: the outline, its courts, the parts that rise higher and how many floors each has, the porch
# roofs' height (5.5 m), lawns, car parks and lanes, all from OpenStreetMap (places.json). The map also
# says the middle's roof is red.
# ESTIMATED: the whole look of the headquarters. No free photo of its outside was found: white walls,
# columns, cornices and window frames follow its nickname and Kathmandu's other palaces.
# Bhadrakali: outlines from the map; brick, dark carved windows, lattice eaves and tiles from a photo of
# the rebuilding (CREDITS.md). ESTIMATED: the temple's own size, tiers and place in the court.
import math
import campus
from campus import Block, board, compound, cooler, gateway, hedge, mouth, off_road, painted, panes, porch, standing
from common import Build, clearance, inside
from facade import GLASS, Site, Wall, clipped, flag, flowers, lawn, norfolk, tree
from ground import PLACES, apron, area, band, baluster_line, bench, flat, grown, lamp, middle, mix, near_line, outline_of, posts, rail, trees_in, urn
from temples import NORTH_, SOUTH_, Spot, beam, fit, house as newa, lathe as turned, lion, pagoda, pinnacle

WHITE, SHADE, STONEY, RED_ROOF = '#fdfcf8', '#f1eee6', '#e4e0d6', '#a23a2c'
HQ = [(-4809.1, -793.9), (-4817.2, -812.8), (-4788.0, -825.2), (-4793.9, -838.7), (-4758.4, -853.8), (-4752.5, -840.3), (-4717.6, -855.1), (-4709.6, -836.7), (-4702.7, -839.6), (-4697.4, -827.2), (-4704.2, -824.3), (-4696.9, -807.3), (-4719.1, -797.9), (-4729.6, -822.1), (-4745.4, -815.4), (-4735.0, -791.3), (-4759.1, -781.0), (-4769.5, -805.1), (-4785.3, -798.4), (-4774.9, -774.2), (-4796.6, -765.0), (-4803.5, -781.0)]
HQ_RING = [(-4859.5, -833.0), (-4846, -840.5), (-4812, -855.5), (-4762, -876.3), (-4731, -889.5), (-4701, -861.5), (-4691, -863), (-4671.5, -821), (-4676, -812), (-4683, -807.6), (-4806, -756.2), (-4822, -753.5)]
HQ_GATE = (-4843.6, -840.4, 0.92, -0.38, 6.4)


def classical(o, detail, bay=3.4, pilasters=True, skip=()):
    """White walls in the palace manner: a banded ground floor, tall framed windows, cornices, pilasters."""
    for w in o.walls:
        if w.length < 1.3:
            continue
        top = o.high
        w.slab('render', -0.25, w.length + 0.25, top - 0.55, top - 0.25, 0.28, WHITE)
        w.slab('render', -0.45, w.length + 0.45, top - 0.25, top, 0.55, SHADE)
        if not w.upper:
            w.slab('render', -0.15, w.length + 0.15, o.rise - 0.3, o.rise, 0.24, SHADE)
            if detail == 0:
                for k in range(1, 7):
                    w.quad('paint', 0, w.length, k * 0.47, k * 0.47 + 0.04, 0.015, '#c9c4b6')
        if detail == 0 and w.length > 3:
            for k in range(int(w.length / 0.55)):
                w.slab('render', 0.1 + k * 0.55, 0.34 + k * 0.55, top - 0.75, top - 0.55, 0.22, WHITE)
        n = max(1, round(w.length / bay))
        step = w.length / n
        for k in range(n):
            u = (k + 0.5) * step
            if step < 1.7:
                continue
            for f in range(o.floors):
                y = f * o.rise
                if any(w is q and a - 0.8 < u < c + 0.8 and f < t for q, a, c, t in skip):
                    continue
                if detail < 2:
                    w.quad('render', u - 0.95, u + 0.95, y + 0.75, y + o.rise - 0.62, 0.04, SHADE)
                    if f and detail == 0:
                        w.slab('render', u - 1.05, u + 1.05, y + o.rise - 0.68, y + o.rise - 0.5, 0.24, WHITE)
                        w.slab('paint', u - 1.0, u + 1.0, y + 0.72, y + 0.86, 0.2, WHITE)
                panes(w, u, y + 0.9, 1.45, o.rise - 1.65, detail, 2, '#f8f8f4', out=0.07)
            if pilasters and detail < 2 and k:
                w.slab('render', k * step - 0.2, k * step + 0.2, o.rise if not w.upper else 0, top - 0.55, 0.16, WHITE)
        if pilasters and detail < 2:
            for u in (0.0, w.length - 0.5):
                w.slab('render', u, u + 0.5, 0, top - 0.55, 0.2, WHITE)


def giant(b, w, u0, u1, y0, y1, out, n, detail, solid=None, r=0.42):
    """Tall columns in a row before a wall."""
    from facade import column
    for k in range(n):
        x, y, z = w.at(u0 + (u1 - u0) * k / (n - 1), y0, out)
        column(b, x, y, z, r, y1 - y0, detail, WHITE, SHADE, sides=16)
        if solid is not None and detail == 0 and y0 < 2:
            solid.box('collision', (x, y + 1.5, z), (r * 2, 3.4, r * 2), yaw=w.yaw)


def army(detail, ground, solid, data, world, lists):
    b = Build()
    segments = world.near((-4880, -910, -4650, -735), 20)
    s = Site(b, solid, ground, (-4766, -815), 0.0, detail)
    s.segments = segments
    plan = off_road(HQ, segments, 0.8)
    o = Block(s, plan, 5, 3.7, 'render', WHITE, plinth=0.7, plinth_colour=STONEY)
    front = min((w for w in o.walls if w.length > 30), key=lambda w: math.dist(w.at(w.length / 2, 0)[::2], (-4776, -846)))
    long = max((w for w in o.walls if w.n[1] < -0.7), key=lambda w: w.length)
    m = front.length / 2
    classical(o, detail, skip=[(front, m - 9, m + 9, 9)])
    o.parapet(0.2, 'render', WHITE, SHADE)
    if detail < 2:
        for w in o.walls:
            if w.length > 5 and not w.inner:
                line = [w.at(0.3, 0, -0.3)[::2], w.at(w.length - 0.3, 0, -0.3)[::2]]
                baluster_line(b, solid, line, o.y + o.high + 0.2, 1 if detail else 0, WHITE, 0.95, gap=0.62, pier=4.4, hard=False)
    o.roof(81, 5, 5)
    # ---- the front: a portico the height of the building, a pediment with the army's crossed blades ----
    from facade import column
    for f in range(5):
        for k in range(5):
            u = m - 7.2 + k * 3.6
            if f == 0:
                continue
            front.quad('render', u - 0.95, u + 0.95, f * 3.7 + 0.5, f * 3.7 + 3.2, 0.05, SHADE)
            front.arch('glass', u, f * 3.7 + 0.6, 1.4, 1.7, 0.08, GLASS)
            if detail == 0:
                front.slab('metal', u - 0.03, u + 0.03, f * 3.7 + 0.6, f * 3.7 + 2.9, 0.14, '#f8f8f4', 0.08)
        if detail < 2 and f:
            rail(b, solid, [front.at(m - 8.8, 0, 1.0)[::2], front.at(m + 8.8, 0, 1.0)[::2]], lambda x, z, h=o.y + f * 3.7: h, detail, 0.95, WHITE, 0.3, 'paint', 3.6, hard=False)
        if f:
            front.slab('render', m - 9.4, m + 9.4, f * 3.7 - 0.28, f * 3.7, 1.25, WHITE)
    deep = 3.4
    giant(b, front, m - 8.6, m + 8.6, 5.9, 17.6, deep - 0.8, 6, detail, None, 0.52)
    front.slab('render', m - 9.8, m + 9.8, 17.6, 18.7, deep, WHITE)
    front.slab('render', m - 10.2, m + 10.2, 18.7, 19.0, deep + 0.4, SHADE)
    front.gable('render', m - 9.8, m + 9.8, 19.0, 3.4, deep, WHITE, SHADE, 0.0)
    if detail < 2:
        c = front.at(m, 20.1, deep + 0.1)
        for sg in (-1, 1):
            # Crossed khukuris on a red roundel.
            beam(b, 'gilt', front.at(m - sg * 0.8, 19.6, deep + 0.18), front.at(m + sg * 0.1, 20.4, deep + 0.18), 0.12, '#d2a02e')
            beam(b, 'gilt', front.at(m + sg * 0.1, 20.4, deep + 0.18), front.at(m + sg * 0.75, 20.7, deep + 0.18), 0.18, '#d2a02e')
        b.face('paint', [front.at(m + 0.95 * math.cos(k * math.tau / 20), 20.2 + 0.95 * math.sin(k * math.tau / 20), deep + 0.08) for k in range(20)], '#8f1f22')
        front.write('army', m, 17.8, 0.66, deep + 0.03, '#8f1f22')
    # ---- the porch the drive passes under: the map's own roof, 5.5 m up, on square and round posts ----
    for ident, near in ((1173209389, front), (1173209392, None)):
        p = outline_of('army', ident)
        lift = max(ground(*q) for q in p) + 5.5
        q = p if sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(p, p[1:] + p[:1])) < 0 else p[::-1]
        flat(b, 'concrete', q, lift + 0.5, '#d5d1c6')
        flat(b, 'render', q, lift - 0.3, WHITE, under=True)
        for i, (a, c) in enumerate(zip(q, q[1:] + q[:1])):
            for w in (Wall(b, c, a, lift), Wall(b, a, c, lift)):
                w.quad('render', 0, w.length, -0.3, 0.5, 0.0, WHITE)
            l = math.dist(a, c)
            k = max(1, round(l / 4.6))
            for j in range(k):
                x, z = mix(mix(a, c, j / k), middle(q), 0.07)
                if clearance((x, z), segments) < 0.7 or inside((x, z), plan):
                    continue
                g = ground(x, z)
                b.box('render', (x, g + 0.4, z), (1.0, 1.4, 1.0), SHADE, front.yaw, skip=('bottom',))
                column(b, x, g + 1.05, z, 0.33, lift - g - 1.2, detail, WHITE, SHADE)
                if detail == 0:
                    solid.box('collision', (x, g + 1.6, z), (1.0, 3.6, 1.0), yaw=front.yaw)
        if detail < 2:
            baluster_line(b, solid, q + q[:1], lift + 0.5, detail, WHITE, 0.85, hard=False)
    x, y, z = front.at(m, 0, 13.2)
    face = max((Wall(b, a, c, 0) for a, c in zip(outline_of('army', 1173209389), outline_of('army', 1173209389)[1:] + outline_of('army', 1173209389)[:1])), key=lambda w: abs(w.at(w.length / 2, 0)[2]) * (w.length > 8))
    if face.n[1] > 0:
        face = Wall(b, face.at(face.length, 0)[::2], face.a, 0)
    face.y = max(ground(*q) for q in outline_of('army', 1173209389)) + 5.5
    if detail < 2:
        board(face, face.length / 2, -0.28, 15, 1.7, 0.2, '#8f1f22', [('armyHq', 0.9, '#f3d58a'), ('armyEn', 0.5, '#ffffff')], detail)
    # The great doors behind it, up a flight of steps.
    front.quad('glass', m - 6.6, m + 6.6, 0.0, 3.0, 0.07, GLASS)
    if detail < 2:
        for k in range(9):
            u = m - 6.6 + k * 1.65
            front.slab('wood', u - 0.09, u + 0.09, 0, 3.05, 0.16, '#5a3a26', 0.06)
        front.slab('render', m - 7.2, m + 7.2, 3.05, 3.4, 0.3, WHITE)
        drop = -o.low - 0.6
        for k in range(max(2, math.ceil(drop / 0.17))):
            front.slab('stone', m - 7, m + 7, -drop - 0.3, -k * 0.17, 1.3 + k * 0.24, '#c9c4b8')
        if detail == 0:
            n = max(2, math.ceil(drop / 0.17))
            f = [front.at(m - 7, -drop - 0.1, 1.5 + n * 0.24), front.at(m + 7, -drop - 0.1, 1.5 + n * 0.24), front.at(m + 7, 0, 1.4), front.at(m - 7, 0, 1.4)]
            solid.face('collision', f)
            f = [front.at(m - 7, 0, 1.4), front.at(m + 7, 0, 1.4), front.at(m + 7, 0, 0), front.at(m - 7, 0, 0)]
            solid.face('collision', f)
    # ---- the parts that rise higher: two wings of one more floor, the middle of three under a red roof ----
    for ident, floors in ((1173209394, 1), (1173209395, 1), (1173209396, 3)):
        up = Block(s, outline_of('army', ident), floors, 3.7, 'render', WHITE, base=o.y + o.high, hard=False)
        classical(up, detail, 3.2)
        if floors == 1:
            up.parapet(0.6, 'render', WHITE, SHADE)
            up.roof(ident % 83, 1, 3, cabin=False)
            continue
        r, inn = up.ring, None
        c = middle(r)
        out = [mix(c, p, 1 + 1.3 / math.dist(p, c)) for p in r]
        h = up.y + up.high
        # A hipped roof with a long ridge.
        e = max(((a, d) for a, d in zip(r, r[1:] + r[:1])), key=lambda t: math.dist(*t))
        e = ((e[1][0] - e[0][0]) / math.dist(*e), (e[1][1] - e[0][1]) / math.dist(*e))
        ridge = [(c[0] - e[0] * 5, c[1] - e[1] * 5), (c[0] + e[0] * 5, c[1] + e[1] * 5)]
        for a, d in zip(out, out[1:] + out[:1]):
            near = [min(ridge, key=lambda k: math.dist(k, q)) for q in (a, d)]
            f = [(a[0], h, a[1]), (d[0], h, d[1]), (near[1][0], h + 4.2, near[1][1])] + ([(near[0][0], h + 4.2, near[0][1])] if near[0] != near[1] else [])
            b.face('tiles', f, RED_ROOF)
            w = Wall(b, a, d, h)
            w.quad('render', 0, w.length, -0.3, 0.02, 0, WHITE)
        flat(b, 'render', out, h - 0.3, SHADE, under=True)
        flag(b, *ridge[0], h + 4.0, 9, detail)
        w = max((v for v in up.walls if v.n[1] < -0.7), key=lambda v: v.length)
        if detail < 2:
            # A clock in the attic, facing Tundikhel.
            u, y = w.length / 2, up.high - 1.9
            w.slab('render', u - 1.6, u + 1.6, y - 1.6, y + 1.35, 0.3, WHITE)
            b.face('paint', [w.at(u + 1.25 * math.cos(k * math.tau / 24), y + 1.25 * math.sin(k * math.tau / 24), 0.34) for k in range(24)], '#fbfaf4')
            for a, l in ((1.1, 0.95), (2.7, 0.65)):
                beam(b, 'metal', w.at(u, y, 0.38), w.at(u + l * math.cos(a), y + l * math.sin(a), 0.38), 0.08, '#22262a')
    # ---- the grounds: lawns, hedges, car parks, the flag court ----
    for ident in (1173209379, 1173209386, 1173209387, 1173227152, 1173261324, 1173261326, 1173209380, 1173209381):
        r = outline_of('army', ident)
        lawn(b, r, ground, segments, clearance, detail, 3.0, 0.4)
        if area(r) > 100 and ident not in (1173209380, 1173209381):
            for a, c in zip(r, r[1:] + r[:1]):
                a, c = mix(a, middle(r), 0.04), mix(c, middle(r), 0.04)
                if math.dist(a, c) > 1.5 and clearance(mix(a, c, 0.5), segments) > 0.8:
                    hedge(b, a, c, ground, detail, segments, 0.6, '#3a6a2a')
    for ident in (1173209382, 1173209383):
        r = outline_of('army', ident)
        flat(b, 'tarmac', r, lambda x, z: ground(x, z) + 0.08, '#ffffff')
        if detail < 2:
            e = max(zip(r, r[1:] + r[:1]), key=lambda t: math.dist(*t))
            n = int(math.dist(*e) / 2.6)
            for k in range(n + 1):
                a = mix(*e, k / n)
                c = middle(r)
                v = (-(e[1][1] - e[0][1]), e[1][0] - e[0][0])
                l = math.hypot(*v) * (1 if v[0] * (c[0] - a[0]) + v[1] * (c[1] - a[1]) > 0 else -1)
                d = (a[0] + v[0] / l * 4.4, a[1] + v[1] / l * 4.4)
                if inside(mix(a, d, 0.5), r):
                    band(b, 'marking', [a, d], -0.05, 0.05, lambda x, z: ground(x, z) + 0.13, '#f0efe8')
    p = middle(outline_of('army', 1173209379))
    y = ground(*p)
    for r, h in ((4.6, 0.25), (3.2, 0.6), (2.0, 0.95)):
        b.tube('stone', (p[0], y - 0.3, p[1]), r, r, h + 0.3, (28, 16, 8)[detail], '#d8d3c6')
    flag(b, *p, y + 0.9, 18, detail)
    if detail == 0:
        solid.tube('collision', (p[0], y - 0.3, p[1]), 4.6, 4.6, 0.55, 12)
        solid.box('collision', (p[0], y + 2, p[1]), (0.4, 4, 0.4))
        for k in range(60):
            a = k * math.tau / 60
            flowers(b, p[0] + 5.3 * math.cos(a), ground(p[0] + 5.3 * math.cos(a), p[1] + 5.3 * math.sin(a)) + 0.03, p[1] + 5.3 * math.sin(a), 0.4, ('#d8322c', '#f0a21c') if k % 6 < 3 else ('#f3f0e6', '#f3c23a'), 9, k)
    # Two old field guns on the lawn, mouths to Tundikhel.
    for sg in (-1, 1):
        q = (p[0] + sg * 11, p[1] - 5 - sg * 4.5)
        if inside(q, outline_of('army', 1173209379)):
            gun(b, solid, ground, *q, math.pi - 0.4, detail)
    for i, q in enumerate(((-4749, -873), (-4719, -872), (-4742, -858), (-4836, -800), (-4829, -779), (-4850, -822), (-4683, -838), (-4689, -853))):
        if clearance(q, segments) > 1.4 and not inside(q, plan):
            norfolk(b, q[0], ground(*q), q[1], 7 + i % 3 * 1.8, detail, seed=i + 40)
    for i, q in enumerate(((-4726, -862), (-4756, -868), (-4810, -848), (-4825, -845), (-4843, -812), (-4822, -764), (-4678, -826), (-4752, -795), (-4731, -803), (-4768, -788))):
        if clearance(q, segments) > 1.2:
            clipped(b, q[0], ground(*q) + 0.75, q[1], 0.8, detail, seed=i)
    for q in ((-4799, -853), (-4768, -871), (-4830, -838), (-4815, -778), (-4835, -826), (-4712, -868)):
        if clearance(q, segments) > 0.8:
            lamp(b, solid, q[0], ground(*q), q[1], detail, 4.6, '#2b3135', 2)
    # ---- the wall and railings, the guarded gate, the notice ----
    gx, gz, ex, ez, wide = HQ_GATE
    gateway(s, (gx, gz), (ex, ez), wide, segments, detail, 'render', 4.6, ('armyHq', 'armyEn'), WHITE, '#8f1f22', '#2b3135')
    runs = compound(s, HQ_RING, segments, [(gx, gz, wide / 2 + 1.4)], [plan], detail, 2.2, 'render', WHITE, SHADE, rail='#2b3135')
    painted(s, runs, (gx + 11, gz - 5), 'noEntry', 0.6, '#8f1f22', detail, back='#f6f4ee')
    for q, yaw in (((gx + 5.6, gz + 0.6), 2.76), ((-4803.5, -862.6), 2.7)):
        if clearance(q, segments) > 1.0:
            y = ground(*q)
            for i, tone in enumerate(('#b3202a', '#f4f2ea', '#b3202a', '#f4f2ea', '#b3202a')):
                b.box('paint', (q[0], y + 0.12 + i * 0.24, q[1]), (1.2, 0.24, 1.2), tone, yaw, skip=('bottom', 'top'))
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                b.box('paint', (q[0] + (i * math.cos(yaw) + j * math.sin(yaw)) * 0.54, y + 1.8, q[1] + (-i * math.sin(yaw) + j * math.cos(yaw)) * 0.54), (0.1, 1.3, 0.1), '#f4f2ea', yaw)
            b.tube('paint', (q[0], y + 2.4, q[1]), 1.05, 0.05, 0.7, 4, '#8f1f22')
            if detail == 0:
                solid.box('collision', (q[0], y + 1, q[1]), (1.2, 2.2, 1.2), yaw=yaw)
    return b


def gun(b, solid, ground, x, z, yaw, detail):
    """An old field gun on two spoked wheels."""
    s = Spot(x, z, yaw, ground(x, z))
    b.tube('metal', s.at(0, 0, 0), 0.01, 0.01, 0.02, 3, '#33413a')
    beam(b, 'metal', s.at(0, 0.95, -0.9), s.at(0, 1.45, 2.3), 0.24, '#33413a')
    beam(b, 'metal', s.at(0, 0.8, 0), s.at(0, 0.08, -2.4), 0.2, '#33413a')
    if detail == 2:
        return
    s.box(b, 'metal', 0, 1.15, 0.35, 1.5, 0.9, 0.05, '#3c4c42')
    for u in (-0.75, 0.75):
        for k in range(12):
            a, c = k * math.tau / 12, (k + 1) * math.tau / 12
            beam(b, 'metal', s.at(u, 0.62 + 0.6 * math.sin(a), 0.6 * math.cos(a)), s.at(u, 0.62 + 0.6 * math.sin(c), 0.6 * math.cos(c)), 0.09, '#24292a')
            if k % 2 == 0:
                beam(b, 'metal', s.at(u, 0.62, 0), s.at(u, 0.62 + 0.6 * math.sin(a), 0.6 * math.cos(a)), 0.05, '#4a5a4e')
    if detail == 0:
        s.box(solid, 'collision', 0, 0.6, 0, 1.6, 1.3, 2.4)


# ---------------------------------------------------------------- Bhadrakali
ISLAND = 193705372


def bhadrakali(detail, ground, solid, data, world, lists):
    b = Build()
    segments = world.near((-4800, -1080, -4700, -980), 20)
    ring = outline_of('army', ISLAND)
    s = Site(b, solid, ground, (-4757, -1020), 0.0, detail)
    s.segments = segments
    base = ground(-4757, -1020)
    # ---- the temple: two tiers of tiles on a stepped plinth, gilt above, lions at the steps ----
    spot = Spot(-4757.5, -1020.4, SOUTH_, base)
    pagoda(b, solid, spot, 10.6, 10.6, detail, 2, 2, 0.32, 0.55, 0.62, 3.1, 2.0, gilt_top=True)
    if detail < 2:
        for u in (-1.9, 1.9):
            lion(b, spot, u, 0.0, 6.4, 0.75)
    # Bells hung in frames, a tall lamp pillar, stands of oil lamps, tridents, strings of flags.
    for x in (-4748.6, -4766.4):
        bell(b, solid, x, base, -1016.6, detail)
    for i, (x, z) in enumerate(((-4752.2, -1013.9), (-4762.8, -1013.9), (-4750.8, -1026.0))):
        lampstand(b, solid, x, base, z, detail, i)
    turned(b, 'stone', (-4757.5, base, -1012.6), [(0.55, 0), (0.55, 0.25), (0.3, 0.35), (0.22, 1.9), (0.34, 2.0), (0.34, 2.12)], 10, '#a9a295')
    turned(b, 'gilt', (-4757.5, base + 2.12, -1012.6), [(0.3, 0), (0.22, 0.3), (0.3, 0.5), (0.05, 0.7)], 10, '#d2a02e')
    # The court: brick paving in stone bands.
    step = (1.6, 3.2, 6.4)[detail]
    for i in range(math.floor(-4788 / step), math.ceil(-4717 / step)):
        for j in range(math.floor(-1070 / step), math.ceil(-993 / step)):
            q = [(i * step, j * step), ((i + 1) * step, j * step), ((i + 1) * step, (j + 1) * step), (i * step, (j + 1) * step)]
            m = middle(q)
            if all(inside(p, ring) and clearance(p, segments) > 1.6 for p in q):
                court = -4777 < m[0] < -4736 and -1028 < m[1] < -1003 or m[0] > -4742 and m[1] > -1040 or -4776 < m[0] < -4755 and m[1] < -1040
                flat(b, 'paving' if court else 'lawn', q, lambda x, z: ground(x, z) + 0.06, ('#d8c4b0' if (i + j) % 6 else '#c9c2b2') if court else '#ffffff')
    # ---- the new buildings round it, two and three storeys, all brick and dark timber ----
    long = fit(outline_of('army', 342674779), SOUTH_)
    newa(b, solid, Spot(*long[0], long[1], ground(*long[0])), long[2] - 0.6, long[3] - 0.6, 3, detail, centre_window=True)
    # The horseshoe to the north, as three ranges along its arms.
    for a, c, wide, floors in (((-4780.4, -1038.1), (-4767.4, -1038.1), 4.3, 2), ((-4777.8, -1036.2), (-4777.8, -1058.2), 5.2, 2), ((-4774.8, -1055.7), (-4761.4, -1055.7), 5.2, 2), ((-4761.0, -1055.4), (-4741.0, -1038.9), 5.4, 2)):
        m, l = mix(a, c, 0.5), math.dist(a, c)
        yaw = math.atan2(-(c[1] - a[1]), c[0] - a[0])
        newa(b, solid, Spot(*m, yaw, ground(*m)), l, wide, floors, detail)
    for ident, floors in ((908516561, 1), (908516562, 2), (908516563, 2), (908516560, 1), (908516564, 2)):
        p = off_road(outline_of('army', ident), segments, 1.2)
        c, yaw, w, d = fit(p, NORTH_)
        newa(b, solid, Spot(*c, yaw, ground(*c)), w - 0.5, d - 0.5, floors, detail)
    # ---- the low wall and rail round the island, the two ways in ----
    gates = [(*q[:2], 2.6) for q in BHADRA_GATES]
    runs = compound(s, ring, segments, gates, [], detail, 0.95, 'brick', '#ffffff', '#cfc6b2')
    if detail < 2:
        for p, q in runs:
            h = max(ground(*p), ground(*q)) + 1.05
            rail(b, solid, [p, q], lambda x, z, h=h: h, detail, 0.75, '#7a2a22', 0.28, hard=False)
    for x, z, yaw in BHADRA_GATES:
        torana(b, solid, ground, x, z, yaw, detail)
        apron(b, (x, z, math.cos(yaw), -math.sin(yaw), 3.6), ground, segments, (math.sin(yaw), math.cos(yaw)), detail)
    busy = lambda p: any(inside(p, outline_of('army', i)) or near_line(p, outline_of('army', i)) < 3.2 for i in (342674779, 342674784, 908516560, 908516561, 908516562, 908516563, 908516564)) or math.dist(p, (-4757.5, -1020.4)) < 11 or any(math.dist(p, q[:2]) < 5 for q in BHADRA_GATES)
    trees_in(s, lists, ring, segments, 14, 41, busy, (1.1, 1.6), 5.5, 3.0)
    for i, (x, z) in enumerate(((-4738.4, -1022), (-4734.5, -1031), (-4768, -1031.0), (-4744, -1026.0), (-4770, -1015.6))):
        if clearance((x, z), segments) > 2 and not busy((x, z)) or i == 0:
            bench(b, solid, x, ground(x, z), z, -math.pi / 2, detail, '#7a2a22')
    # The leaf of the crossing beside it: a planted triangle.
    leaf = grown(outline_of('army', 196249781), -2.0)
    lawn(b, leaf, ground, segments, clearance, detail, 2.0, 0.5)
    c = middle(leaf)
    if detail == 0:
        for k in range(26):
            a = k * 2.4
            q = (c[0] + 0.55 * k ** 0.5 * math.cos(a), c[1] + 0.55 * k ** 0.5 * math.sin(a))
            flowers(b, q[0], ground(*q) + 0.04, q[1], 0.4, ('#e8762a', '#f0a21c'), 9, k)
    return b


BHADRA_GATES = ((-4740.5, -1006.5, 0.42), (-4727.0, -1029.5, 1.72))


def bell(b, solid, x, y, z, detail):
    """A great bell between two stone posts under its own small roof."""
    for u in (-0.8, 0.8):
        b.box('stone', (x + u, y + 1.1, z), (0.26, 2.4, 0.3), '#8f897c', skip=('bottom',))
    b.box('wood', (x, y + 2.35, z), (2.2, 0.2, 0.3), '#4a2f22')
    if detail < 2:
        turned(b, 'gilt', (x, y + 1.15, z), [(0.5, 0), (0.44, 0.12), (0.36, 0.55), (0.3, 0.8), (0.12, 0.95), (0.06, 1.1)], 12, '#a37a2c')
    for sg in (-1, 1):
        f = [(x - 1.35, y + 2.42, z + sg * 0.95), (x + 1.35, y + 2.42, z + sg * 0.95), (x + 1.2, y + 3.05, z), (x - 1.2, y + 3.05, z)]
        b.face('tiles', f if sg > 0 else f[::-1], '#b5684a')
        b.face('wood', [(p[0], p[1] - 0.06, p[2]) for p in (f[::-1] if sg > 0 else f)], '#4a2f22')
    if detail == 0:
        solid.box('collision', (x, y + 1.2, z), (1.9, 2.4, 0.6))


def lampstand(b, solid, x, y, z, detail, seed):
    """A tiered iron rack of little oil lamps."""
    for k, (w, h) in enumerate(((1.9, 0.75), (1.6, 1.05), (1.3, 1.35))):
        b.box('metal', (x, y + h, z - k * 0.16), (w, 0.04, 0.2), '#2f2b28')
        if detail == 0:
            for i in range(int(w / 0.16)):
                p = (x - w / 2 + 0.1 + i * 0.16, y + h + 0.05, z - k * 0.16)
                b.box('gilt', p, (0.09, 0.06, 0.09), '#b9893a')
                if (i * 3 + k + seed) % 4:
                    b.face('lamp', [(p[0] - 0.02, p[1] + 0.03, p[2]), (p[0] + 0.02, p[1] + 0.03, p[2]), (p[0], p[1] + 0.12, p[2])], '#ffb84a')
    for u in (-0.85, 0.85):
        b.box('metal', (x + u, y + 0.7, z - 0.16), (0.05, 1.4, 0.05), '#2f2b28', skip=('bottom',))
    if detail == 0:
        solid.box('collision', (x, y + 0.7, z - 0.16), (1.9, 1.4, 0.5))


def torana(b, solid, ground, x, z, yaw, detail):
    """The way in: two brick piers, a tiled roof across them, the temple's name in red."""
    s = Spot(x, z, yaw, ground(x, z))
    for u in (-2.3, 2.3):
        s.box(b, 'brick', u, 1.7, 0, 0.8, 4.0, 0.8, skip=('bottom',))
        s.box(b, 'stone', u, 3.75, 0, 1.0, 0.16, 1.0, '#b8b0a0')
        if detail == 0:
            s.box(solid, 'collision', u, 1.7, 0, 0.8, 4.0, 0.8)
    s.box(b, 'wood', 0, 3.95, 0, 5.6, 0.26, 0.5, '#4a2f22')
    for sg in (-1, 1):
        f = [s.at(-3.3 * sg, 4.5, 1.15 * sg), s.at(3.3 * sg, 4.5, 1.15 * sg), s.at(3.0 * sg, 5.4, 0), s.at(-3.0 * sg, 5.4, 0)]
        b.face('tiles', f, '#b5684a')
        b.face('wood', [(p[0], p[1] - 0.07, p[2]) for p in f[::-1]], '#4a2f22')
    for u in (-3.0, 3.0):
        f = [s.at(u, 4.45, -1.1), s.at(u, 4.45, 1.1), s.at(u, 5.35, 0)]
        b.face('wood', f, '#5a3a28')
        b.face('wood', f[::-1], '#5a3a28')
    if detail < 2:
        pinnacle(b, s.at(0, 5.35, 0), 0.5)
        for back in (0, 1):
            w = Wall(b, s.at(-2.3, 0, 0.3)[::2], s.at(2.3, 0, 0.3)[::2], s.base) if not back else Wall(b, s.at(2.3, 0, -0.3)[::2], s.at(-2.3, 0, -0.3)[::2], s.base)
            board(w, 2.3, 2.95, 3.7, 0.95, 0.12, '#8a1f1f', [('bhadrakali', 0.44, '#f3d58a'), ('bhadrakaliEn', 0.26, '#ffffff')], detail)
        for k in range(9):
            t = s.at(-1.9 + k * 0.475, 2.75 - 0.0 * k, 0.42)
            b.blob('cloth', t, 0.13, ('#e8762a', '#f0b41c', '#b3202a')[k % 3], squash=1.0)


def clears(name):
    if name == 'bhadrakali':
        return [[list(p) for p in outline_of('army', ISLAND)]]
    return [[list(p) for p in r] for r in (HQ, outline_of('army', 1173209389), outline_of('army', 1173209392), HQ_RING)]


def grounds(name):
    return [[list(p) for p in (HQ_RING if name == 'army' else outline_of('army', ISLAND))]]


def drives(name):
    if name == 'army':
        x, z, ex, ez, wide = HQ_GATE
        return [mouth(x, z, ex, ez, wide, 9)]
    return [mouth(x, z, math.cos(yaw), -math.sin(yaw), 3.6, 5) for x, z, yaw in BHADRA_GATES]


SITES = [('army', army, [-4860, -892, -4670, -752]), ('bhadrakali', bhadrakali, [-4788, -1070, -4678, -993])]
