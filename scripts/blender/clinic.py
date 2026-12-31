# What closes the three hospitals in and fills their yards, as on the campuses: a boundary wall that opens
# only where the map's lanes go through it, a gate with the name in both languages, the name again on the
# wall, department boards, ambulances, waiting shelters, planting and lamps.
# From the map: the grounds of Norvic and Grande and every lane. ESTIMATED: the Teaching Hospital's wall
# (the map gives no outline of its grounds; it follows the roads round it), gate shapes, boards' places.
import math
import campus
from common import chance, clearance, inside
from facade import Wall, clipped, flag, flowers
from ground import apron, bench, lamp, mix, near_line, rail, trees_in
from temples import beam

TEACH_RING = [(-3603, -5058), (-3560, -5104), (-3531, -5136), (-3522, -5137), (-3507, -5152), (-3498, -5160), (-3474, -5184), (-3460, -5185), (-3382, -5160), (-3352, -5106), (-3352, -5098), (-3345, -5076), (-3361, -5023), (-3382, -4992), (-3385, -4987.5), (-3411, -4998.5), (-3438, -5000.5), (-3484, -5017), (-3506, -5012), (-3514, -4994), (-3573, -5016), (-3578, -5035), (-3597, -5042)]
BOX = {'teaching': (-3620, -5200, -3330, -4960), 'norvic': (-4600, -80, -4440, 90), 'grande': (-4060, -7020, -3780, -6890)}
# The gate that carries the name: near this crossing. Its colours, and the boards' keys.
STYLE = {
    'teaching': dict(at=(-3415, -5001), ring=TEACH_RING, mat='brick', tone='#f6d9c8', cap='#d9cdb6', panel='#1d3591', keys=('teaching', 'teachingEn'), rail='#2b4a7a', ink='#1d3591'),
    'norvic': dict(at=(-4495.7, 52.3), ring=None, mat='render', tone='#ece9de', cap='#4fae6e', panel='#2f8a4c', keys=('norvicNe', 'norvic'), rail='#2f6a44', ink='#23307c'),
    'grande': dict(at=(-3858, -6982), ring=None, mat='render', tone='#efece2', cap='#e6d078', panel='#1c7a4a', keys=('grandeNe', 'grandeFull'), rail='#4a5a50', ink='#1c7a4a'),
}
# A way in that the map does not draw: Norvic's forecourt straight from the road.
EXTRA = {'norvic': [(-4532.0, 21.6, 0.757, 0.653, 6.0)]}
BOARDS = {
    'teaching': [((-3428, -5012), -0.35, 3.6, 1.5, '#1d3591', ('opd', 'opdEn')), ((-3500, -5026), -0.35, 3.0, 1.4, '#c4161c', ('emergencyNe', 'emergency')), ((-3398, -5012), -0.35, 2.8, 1.3, '#1f7a4c', ('laboratory', 'radiology')), ((-3540, -5049), 0.35, 2.4, 1.2, '#c4161c', ('bloodBank',)), ((-3420, -4996), -0.35, 1.7, 1.1, '#1d3591', ('noHorn',)), ((-3395, -5002), -0.35, 2.0, 1.0, '#2a62b0', ('parking',))],
    'norvic': [((-4505, 41), -0.7, 2.0, 1.0, '#2a62b0', ('parking',)), ((-4521, 28), -0.7, 2.6, 1.3, '#c4161c', ('emergencyNe', 'emergency')), ((-4546, 9), -0.7, 2.6, 1.3, '#2f8a4c', ('opd', 'opdEn'))],
    'grande': [((-3866, -6975), 3.1, 2.4, 1.3, '#c4161c', ('emergencyNe', 'emergency')), ((-3846, -6975), 3.1, 2.0, 1.0, '#2a62b0', ('parking',)), ((-3880, -6942), 1.57, 2.8, 1.4, '#1c7a4a', ('opd', 'opdEn')), ((-3880, -6956), 1.57, 2.6, 1.3, '#1d3591', ('laboratory', 'radiology')), ((-3868, -6990), 3.1, 1.6, 1.0, '#1d3591', ('noHorn',))],
}
AMBULANCES = {'teaching': [(-3507, -5031), (-3511, -5033), (-3486, -5017)], 'norvic': [(-4541, 9), (-4524, 25)], 'grande': [(-3884, -6938), (-3885, -6950), (-3880, -6975)]}
SHELTERS = {'teaching': [(-3445, -5010), (-3400, -5018)], 'norvic': [(-4482, 40)], 'grande': [(-3886, -6968), (-3868, -6936)]}


def ring_of(name):
    r = STYLE[name]['ring'] or campus.ring(name, campus.GROUNDS[name])['p'][:-1]
    return [tuple(q) for q in r]


def gates(name, segments):
    """Every place a lane goes through the wall, as (x, z, along x, along z, width), the named gate first."""
    ring, out = ring_of(name), []
    for a, c in zip(ring, ring[1:] + ring[:1]):
        e = (c[0] - a[0], c[1] - a[1])
        for p, q, h in segments:
            d = (q[0] - p[0], q[1] - p[1])
            k = d[0] * e[1] - d[1] * e[0]
            if abs(k) < 1e-9 or h >= 3:
                continue
            t, u = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / k, ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / k
            # Square across the lane, and only where it does cut through rather than brush along the wall.
            l = math.hypot(*d)
            if 0 <= t <= 1 and 0 <= u <= 1 and abs(k) / l / math.hypot(*e) > 0.45:
                g = (p[0] + d[0] * t, p[1] + d[1] * t, -d[1] / l, d[0] / l, 2 * h + 2.2)
                if all(math.dist(g[:2], o[:2]) > 9 for o in out):
                    out.append(g)
    at = STYLE[name]['at']
    out.sort(key=lambda g: math.dist(g[:2], at))
    return out + EXTRA.get(name, [])


def plans_of(name, segments):
    own = [campus.off_road(campus.ring(name, i)['p'][:-1], segments) for i in campus.BUILDINGS[name][1]]
    return own + [campus.off_road(p, segments) for _, p, _ in campus.minors(name)]


def free(p, r, segments, plans, taken, ring):
    """The nearest spot to `p` with `r` metres clear of lanes, walls and what is there already."""
    for k in range(220):
        a, d = k * 2.39996, 0.55 * math.sqrt(k)
        q = (p[0] + d * math.cos(a), p[1] + d * math.sin(a))
        if clearance(q, segments) > r and inside(q, ring) and near_line(q, ring) > r + 0.4 and not any(inside(q, o) or near_line(q, o) < r + 0.3 for o in plans) and all(math.dist(q, t[:2]) > r + t[2] for t in taken):
            taken.append((*q, r))
            return q
    return None


def ambulance(b, solid, ground, x, z, yaw, detail):
    """A white van with a red band, its lamp and its name, nose along `yaw`."""
    c, s = math.cos(yaw), math.sin(yaw)
    y = ground(x, z)
    at = lambda u, h, v: (x + c * u + s * v, y + h, z - s * u + c * v)
    box = lambda mat, u, h, v, w, t, d, tone: b.box(mat, at(u, h, v), (w, t, d), tone, yaw)
    box('paint', 0, 0.95, -0.35, 1.84, 0.95, 4.1, '#f4f4f0')
    box('paint', 0, 1.78, -0.7, 1.74, 0.8, 3.3, '#f4f4f0')
    box('paint', 0, 0.85, 1.95, 1.74, 0.62, 0.8, '#f4f4f0')
    f = [at(-0.8, 1.42, 1.75), at(0.8, 1.42, 1.75), at(0.76, 2.1, 1.0), at(-0.76, 2.1, 1.0)]
    b.face('glass', f, '#ffffff')
    for sg in (-1, 1):
        for u0, u1 in ((-2.1, -0.75), (-0.6, 0.45), (0.55, 0.95)):
            w = Wall(b, at(sg * 0.88, 0, u1 if sg > 0 else u0)[::2], at(sg * 0.88, 0, u0 if sg > 0 else u1)[::2], y)
            w.quad('glass', 0, w.length, 1.5, 2.02, 0.03, '#ffffff')
        w = Wall(b, at(sg * 0.92, 0, 1.7 if sg > 0 else -2.4)[::2], at(sg * 0.92, 0, -2.4 if sg > 0 else 1.7)[::2], y)
        w.quad('paint', 0, w.length, 1.05, 1.27, 0.012, '#d5201e')
        if detail == 0:
            w.write('ambulance', w.length / 2, 1.3, 0.17, 0.02, '#d5201e')
            for v in (-1.55, 1.45):
                b.tube('paint', at(sg * 0.84, 0.0, v), 0.01, 0.01, 0.01, 3, '#1c1d1f')
                k = [at(sg * 0.93, 0.36 + 0.34 * math.sin(i * math.tau / 14), v + 0.34 * math.cos(i * math.tau / 14)) for i in range(14)]
                b.face('paint', k if sg < 0 else k[::-1], '#1c1d1f')
                k = [at(sg * 0.945, 0.36 + 0.19 * math.sin(i * math.tau / 10), v + 0.19 * math.cos(i * math.tau / 10)) for i in range(10)]
                b.face('metal', k if sg < 0 else k[::-1], '#b9bec2')
        box('lamp', sg * 0.62, 0.95, 2.36, 0.3, 0.18, 0.05, '#fdf3d0')
        box('paint', sg * 0.8, 1.2, -2.42, 0.14, 0.5, 0.05, '#c4161c')
    box('paint', 0, 0.45, 2.38, 1.76, 0.2, 0.12, '#4b5054')
    box('paint', 0, 0.45, -2.42, 1.76, 0.2, 0.12, '#4b5054')
    box('lamp', -0.3, 2.27, 0.75, 0.55, 0.16, 0.24, '#e8302a')
    box('lamp', 0.3, 2.27, 0.75, 0.55, 0.16, 0.24, '#3a6ae0')
    if detail == 0:
        w = Wall(b, at(0.8, 0, -2.4)[::2], at(-0.8, 0, -2.4)[::2], y)
        w.write('ambulanceNe', w.length / 2, 1.0, 0.26, 0.03, '#d5201e')
        solid.box('collision', at(0, 1.0, -0.1), (1.84, 2.1, 4.8), yaw=yaw)


def waiting(b, solid, ground, x, z, yaw, detail, tone):
    """An open shelter where families wait: posts, a curved tin roof, benches, a water tap."""
    c, s = math.cos(yaw), math.sin(yaw)
    y = ground(x, z)
    at = lambda u, h, v: (x + c * u + s * v, y + h, z - s * u + c * v)
    b.box('concrete', at(0, 0.02, 0), (6.4, 0.3, 3.4), '#bdb8ac', yaw, skip=('bottom',))
    for u in (-2.9, 0, 2.9):
        for v in (-1.4, 1.4):
            b.box('metal', at(u, 1.4, v), (0.1, 2.6, 0.1), tone, yaw)
            if detail == 0:
                solid.box('collision', at(u, 1.4, v), (0.16, 2.6, 0.16), yaw=yaw)
    n = (8, 4, 2)[detail]
    for k in range(n):
        v0, v1 = -1.9 + 3.8 * k / n, -1.9 + 3.8 * (k + 1) / n
        h = lambda v: 2.65 + 0.6 * (1 - (v / 1.9) ** 2)
        f = [at(-3.3, h(v1), v1), at(3.3, h(v1), v1), at(3.3, h(v0), v0), at(-3.3, h(v0), v0)]
        b.face('metal', f, tone)
        b.face('metal', [(p[0], p[1] - 0.03, p[2]) for p in f[::-1]], '#d9dcd8')
    if detail < 2:
        for u in (-1.6, 1.6):
            p = at(u, 0, -0.9)
            bench(b, solid, p[0], y + 0.17, p[2], yaw, detail, '#8f959a', 2.6)
            p = at(u, 0, 0.9)
            bench(b, solid, p[0], y + 0.17, p[2], yaw + math.pi, detail, '#8f959a', 2.6)


def enclose(s, name, segments, detail, lists):
    """The wall, the gates and the yard of one hospital."""
    b, solid, ground, style = s.b, s.solid, s.ground, STYLE[name]
    ring, plans, ways = ring_of(name), plans_of(name, segments), gates(name, segments)
    taken = [(g[0], g[1], g[4] / 2 + 1.5) for g in ways]
    for i, (x, z, ex, ez, wide) in enumerate(ways):
        campus.gateway(s, (x, z), (ex, ez), wide, segments, detail, style['mat'], 4.7 if i == 0 else 3.0, style['keys'] if i == 0 else None, style['tone'], style['panel'], style['rail'])
        if detail < 2 and i:
            # A striped barrier, raised, at the lesser gates.
            q = (x + ex * (wide / 2 + 1.5), z + ez * (wide / 2 + 1.5))
            if clearance(q, segments) > 0.5:
                y = ground(*q)
                b.box('paint', (q[0], y + 0.5, q[1]), (0.35, 1.1, 0.35), '#e8a51e')
                for k in range(8):
                    beam(b, 'paint', (q[0] - ex * k * 0.12, y + 1.0 + k * 0.5, q[1] - ez * k * 0.12), (q[0] - ex * (k + 1) * 0.12, y + 1.0 + (k + 1) * 0.5, q[1] - ez * (k + 1) * 0.12), 0.1, '#c4161c' if k % 2 else '#f4f4f0')
    for g in EXTRA.get(name, ()):
        apron(b, g, ground, segments, (-g[3], g[2]), detail)
    runs = campus.compound(s, ring, segments, [(g[0], g[1], g[4] / 2 + 1.35) for g in ways], plans + PLAN_AVOID(name), detail, 2.1, style['mat'], style['tone'], style['cap'], rail=style['rail'])
    g = ways[0]
    campus.painted(s, runs, (g[0] + g[2] * 9, g[1] + g[3] * 9), style['keys'][1], 0.55, style['ink'], detail)
    campus.painted(s, runs, (g[0] - g[2] * 9, g[1] - g[3] * 9), style['keys'][0], 0.6, style['ink'], detail)
    # A guards' hut inside the named gate.
    h = free((g[0] + g[2] * 5.5, g[1] + g[3] * 5.5), 1.6, segments, plans, taken, ring)
    if h:
        y, yaw = ground(*h), math.atan2(-g[3], g[2])
        b.box(style['mat'], (h[0], y + 1.2, h[1]), (2.0, 2.8, 2.0), style['tone'], yaw, skip=('bottom',))
        b.box('concrete', (h[0], y + 2.7, h[1]), (2.7, 0.16, 2.7), '#c9c4b8', yaw)
        for k in range(4):
            a = yaw + k * math.pi / 2
            c, sn = math.cos(a), math.sin(a)
            w = Wall(b, (h[0] - c + sn, h[1] + sn + c), (h[0] + c + sn, h[1] - sn + c), y)
            w.quad('paint', 0.35, 1.65, 1.0, 2.1, 0.02, '#e8e6de')
            w.quad('glass', 0.42, 1.58, 1.07, 2.03, 0.04, '#ffffff')
        if detail == 0:
            solid.box('collision', (h[0], y + 1.2, h[1]), (2.0, 2.8, 2.0), yaw=yaw)
    for at, yaw, wide, high, tone, keys in BOARDS[name]:
        q = free(at, wide / 2 + 0.2, segments, plans, taken, ring)
        if q:
            size = min(0.42, high / len(keys) * 0.6)
            campus.standing(b, solid, ground, *q, yaw, wide, high, tone, [(k, min(size, (wide - 0.3) * campus.SIGNS[k]['h'] / campus.SIGNS[k]['w']), '#ffffff') for k in keys], detail, 1.0)
    for i, at in enumerate(AMBULANCES[name]):
        q = free(at, 2.5, segments, plans, taken, ring) if clearance(at, segments) < 40 else None
        if q:
            # Along the nearest lane, ready to go.
            a, c, _ = min(segments, key=lambda t: campus.seg_distance(q, t[0], t[1]))
            ambulance(b, solid, ground, *q, math.atan2(c[0] - a[0], c[1] - a[1]) + (math.pi if i % 2 else 0), detail)
    for i, at in enumerate(SHELTERS[name]):
        q = free(at, 3.9, segments, plans, taken, ring)
        if q:
            wall = min((t for o in plans for t in zip(o, o[1:] + o[:1])), key=lambda t: campus.seg_distance(q, *t))
            waiting(b, solid, ground, *q, math.atan2(-(wall[1][1] - wall[0][1]), wall[1][0] - wall[0][0]), detail, ('#2a6f9a', '#2f8a5a')[i % 2])
    # Lamps and benches beside the lanes, clipped bushes and beds along the buildings, trees by the wall.
    lanes = [t for t in segments if t[2] < 3 and inside(mix(t[0], t[1], 0.5), ring)]
    n = 0
    for a, c, half in lanes:
        l = math.dist(a, c)
        for k in range(int(l / 13) + 1 if l > 6 else 0):
            t, sg = (k * 13 + 5) / l, 1 if (k + n) % 2 else -1
            n += 1
            if t > 1:
                continue
            m = mix(a, c, t)
            q = free((m[0] - (c[1] - a[1]) / l * (half + 1.7) * sg, m[1] + (c[0] - a[0]) / l * (half + 1.7) * sg), 1.0, segments, plans, taken, ring)
            if q and math.dist(q, m) < half + 5:
                if n % 2:
                    lamp(b, solid, q[0], ground(*q), q[1], detail, 4.8, '#c9ccd0', 2, math.atan2(-(c[1] - a[1]), c[0] - a[0]))
                else:
                    bench(b, solid, q[0], ground(*q), q[1], math.atan2(m[0] - q[0], m[1] - q[1]), detail, '#8f959a')
    for o in plans[:3]:
        for i, (a, c) in enumerate(zip(o, o[1:] + o[:1])):
            l = math.dist(a, c)
            for k in range(int(l / 5)):
                m = mix(a, c, (k + 0.5) / max(1, int(l / 5)))
                q = free(m, 0.8, segments, plans, taken, ring) if (i + k) % 2 == 0 else None
                if q and math.dist(q, m) < 2.4 and not inside(q, PORCH(name)):
                    if detail == 0 and k % 3 == 1:
                        flowers(b, q[0], ground(*q) + 0.03, q[1], 0.5, (('#d8322c', '#e8445c'), ('#f0a21c', '#f3c23a'), ('#f0eee6', '#e58ab0'))[k % 3], 14, i * 9 + k)
                    else:
                        clipped(b, q[0], ground(*q) + 0.55, q[1], 0.6, detail, seed=i + k)
    parks = [[tuple(q) for q in o['p'][:-1]] for o in campus.PLAN[name] if o['kind'] == 'area' and 'parking' in str(o['tags'].get('amenity'))]
    trees_in(s, lists, ring, segments, 34, len(name) * 7, lambda p: any(inside(p, o) for o in parks) or any(inside(p, o) or near_line(p, o) < 3.4 for o in plans) or any(math.dist(p, t[:2]) < t[2] + 1.6 for t in taken) or inside(p, PORCH(name)), (1.0, 1.6), 6.0, 2.2)


def PLAN_AVOID(name):
    """Neighbours' houses that stand on the line of the wall."""
    return [[tuple(q) for q in o['p'][:-1]] for o in campus.PLAN[name] if o['kind'] == 'area' and 'building' in o['tags']]


def PORCH(name):
    """Ground before the main door that stays open."""
    if name == 'teaching':
        s = campus.Site(None, None, None, campus.TEACH, campus.TEACH_TURN, 0)
        return [s.p(u, v) for u, v in ((-74, -1), (2, -1), (2, 24), (-74, 24))]
    return [(-4548, 0), (-4522, 20), (-4528, 29), (-4556, 6)] if name == 'norvic' else [(-3892, -6962), (-3873, -6962), (-3873, -6932), (-3892, -6932)]
